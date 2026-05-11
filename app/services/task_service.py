import gzip
import uuid
from datetime import datetime
from pathlib import Path

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.task import Task
from app.models.task_assignee import TaskAssignee
from app.models.task_file import TaskFile
from app.models.task_tag import TaskTag, TaskTagLink
from app.models.employee_department import EmployeeDepartment
from app.models.project import Project
from app.schemas.task import TaskCreate, TaskUpdate


class TaskService:
    MAX_FILES_PER_TASK = 5
    MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024
    STORAGE_DIR = Path(__file__).resolve().parents[1] / "storage" / "task_files"

    def __init__(self, session: AsyncSession):
        self.session = session

    @staticmethod
    def _normalize_tags(value: list[str] | None) -> list[str]:
        if not value:
            return []
        cleaned: list[str] = []
        for item in value:
            name = str(item or "").strip()
            if not name:
                continue
            if len(name) > 32:
                name = name[:32]
            cleaned.append(name)
        # unique preserve order (case-insensitive)
        seen: set[str] = set()
        unique: list[str] = []
        for name in cleaned:
            key = name.lower()
            if key in seen:
                continue
            seen.add(key)
            unique.append(name)
        return unique

    async def _ensure_assignee_allowed(self, *, user_id: int, employee_id: int) -> None:
        result = await self.session.execute(
            select(EmployeeDepartment.employee_id).where(
                EmployeeDepartment.user_id == user_id,
                EmployeeDepartment.employee_id == employee_id,
            )
        )
        if result.scalar_one_or_none() is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignee not found")

    async def _set_task_tags(self, *, task: Task, user_id: int, tags: list[str]) -> None:
        names = self._normalize_tags(tags)
        # Remove existing links
        await self.session.execute(delete(TaskTagLink).where(TaskTagLink.task_id == task.id))
        if not names:
            return

        # Fetch existing tags by lower(name)
        existing_result = await self.session.execute(
            select(TaskTag).where(TaskTag.user_id == user_id, TaskTag.name.in_(names))
        )
        existing = list(existing_result.scalars().all())
        existing_map = {t.name.lower(): t for t in existing}

        tag_models: list[TaskTag] = []
        for name in names:
            found = existing_map.get(name.lower())
            if found is None:
                found = TaskTag(user_id=user_id, name=name)
                self.session.add(found)
                await self.session.flush()
            tag_models.append(found)

        for tag in tag_models:
            self.session.add(TaskTagLink(task_id=task.id, tag_id=tag.id))

    async def _set_task_assignees(self, *, task: Task, user_id: int, employee_ids: list[int]) -> None:
        await self.session.execute(delete(TaskAssignee).where(TaskAssignee.task_id == task.id))
        normalized: list[int] = []
        seen: set[int] = set()
        for employee_id in employee_ids:
            value = int(employee_id)
            if value in seen:
                continue
            await self._ensure_assignee_allowed(user_id=user_id, employee_id=value)
            seen.add(value)
            normalized.append(value)
        for employee_id in normalized:
            self.session.add(TaskAssignee(task_id=task.id, employee_id=employee_id))

    async def _ensure_project_allowed(self, *, user_id: int, project_id: int) -> None:
        result = await self.session.execute(
            select(Project.id).where(
                Project.id == project_id,
                Project.user_id == user_id,
            )
        )
        if result.scalar_one_or_none() is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    async def create_task(self, payload: TaskCreate, user_id: int) -> Task:
        data = payload.model_dump()
        tags = data.pop("tags", [])
        assignee_employee_ids = data.pop("assignee_employee_ids", []) or []
        assignee_employee_id = data.get("assignee_employee_id")
        project_id = data.get("project_id")
        if assignee_employee_id is not None:
            await self._ensure_assignee_allowed(user_id=user_id, employee_id=int(assignee_employee_id))
        if project_id is not None:
            await self._ensure_project_allowed(user_id=user_id, project_id=int(project_id))
        if assignee_employee_ids and assignee_employee_id is None:
            data["assignee_employee_id"] = int(assignee_employee_ids[0])
        if data.get("due_date") is None and data.get("section") in (None, "", "tasks"):
            data["section"] = "inbox"
            data["is_favorite"] = True
        if data.get("due_date") is not None and data.get("section") == "inbox":
            data["section"] = "tasks"
        task = Task(**data, user_id=user_id)
        self.session.add(task)
        await self.session.flush()
        await self._set_task_assignees(task=task, user_id=user_id, employee_ids=assignee_employee_ids)
        await self._set_task_tags(task=task, user_id=user_id, tags=tags)
        await self.session.commit()
        task = await self.get_task(task_id=task.id, user_id=user_id)
        return task

    async def get_task(self, task_id: int, user_id: int) -> Task:
        query = (
            select(Task)
            .options(
                selectinload(Task.attachments),
                selectinload(Task.tag_links).selectinload(TaskTagLink.tag),
                selectinload(Task.assignee),
                selectinload(Task.assignee_links),
            )
            .where(Task.id == task_id, Task.user_id == user_id)
        )
        result = await self.session.execute(query)
        task = result.scalar_one_or_none()
        if task is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Task not found",
            )
        return task

    async def list_tasks(self, user_id: int) -> list[Task]:
        query = (
            select(Task)
            .options(
                selectinload(Task.attachments),
                selectinload(Task.tag_links).selectinload(TaskTagLink.tag),
                selectinload(Task.assignee),
                selectinload(Task.assignee_links),
            )
            .where(Task.user_id == user_id)
            .order_by(Task.id.desc())
        )
        result = await self.session.execute(query)
        return list(result.scalars().all())

    async def update_task(self, task_id: int, payload: TaskUpdate, user_id: int) -> Task:
        task = await self.get_task(task_id=task_id, user_id=user_id)
        updates = payload.model_dump(exclude_unset=True)
        assignee_employee_ids = None
        if "assignee_employee_ids" in updates:
            assignee_employee_ids = updates.pop("assignee_employee_ids") or []
        if "assignee_employee_id" in updates and updates["assignee_employee_id"] is not None:
            await self._ensure_assignee_allowed(user_id=user_id, employee_id=int(updates["assignee_employee_id"]))
        if "project_id" in updates and updates["project_id"] is not None:
            await self._ensure_project_allowed(user_id=user_id, project_id=int(updates["project_id"]))
        tags = None
        if "tags" in updates:
            tags = updates.pop("tags")
        if "due_date" in updates:
            if updates["due_date"] is None:
                updates.setdefault("section", "inbox")
                updates.setdefault("is_favorite", True)
            elif task.section == "inbox":
                updates.setdefault("section", "tasks")
        for key, value in updates.items():
            setattr(task, key, value)
        if assignee_employee_ids is not None:
            task.assignee_employee_id = int(assignee_employee_ids[0]) if assignee_employee_ids else None
            await self._set_task_assignees(task=task, user_id=user_id, employee_ids=assignee_employee_ids)
        if tags is not None:
            await self._set_task_tags(task=task, user_id=user_id, tags=tags or [])
        await self.session.commit()
        return await self.get_task(task_id=task.id, user_id=user_id)

    async def delete_task(self, task_id: int, user_id: int) -> None:
        task = await self.get_task(task_id=task_id, user_id=user_id)
        await self.session.delete(task)
        await self.session.commit()

    async def create_inbox_task(
        self,
        *,
        title: str,
        description: str | None,
        user_id: int,
        files: list,
        color: str | None = None,
        assignee_employee_id: int | None = None,
        project_id: int | None = None,
        assignee_employee_ids: list[int] | None = None,
        tags: list[str] | None = None,
    ) -> Task:
        if len(files) > self.MAX_FILES_PER_TASK:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Можно прикрепить не более {self.MAX_FILES_PER_TASK} файлов",
            )

        self.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
        file_models: list[TaskFile] = []

        for file in files:
            content = await file.read()
            if len(content) > self.MAX_FILE_SIZE_BYTES:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Файл {file.filename} превышает 10 МБ",
                )
            stored_name = f"{uuid.uuid4().hex}.gz"
            file_path = self.STORAGE_DIR / stored_name
            compressed = gzip.compress(content, compresslevel=9)
            file_path.write_bytes(compressed)

            file_models.append(
                TaskFile(
                    original_name=file.filename or "file",
                    stored_name=stored_name,
                    content_type=file.content_type or "application/octet-stream",
                    size_bytes=len(content),
                )
            )

        if assignee_employee_id is not None:
            await self._ensure_assignee_allowed(user_id=user_id, employee_id=int(assignee_employee_id))
        if project_id is not None:
            await self._ensure_project_allowed(user_id=user_id, project_id=int(project_id))
        normalized_ids = [int(v) for v in (assignee_employee_ids or [])]
        if normalized_ids and assignee_employee_id is None:
            assignee_employee_id = normalized_ids[0]

        task = Task(
            title=title,
            description=description,
            status="todo",
            priority="medium",
            due_date=None,
            user_id=user_id,
            is_favorite=True,
            section="inbox",
            color=color.strip() if color else None,
            assignee_employee_id=assignee_employee_id,
            project_id=project_id,
            attachments=file_models,
        )
        self.session.add(task)
        await self.session.flush()
        await self._set_task_assignees(task=task, user_id=user_id, employee_ids=normalized_ids)
        await self._set_task_tags(task=task, user_id=user_id, tags=tags or [])
        await self.session.commit()
        return await self.get_task(task_id=task.id, user_id=user_id)

    async def _store_files(self, files: list) -> list[TaskFile]:
        if len(files) > self.MAX_FILES_PER_TASK:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Можно прикрепить не более {self.MAX_FILES_PER_TASK} файлов",
            )

        self.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
        file_models: list[TaskFile] = []
        for file in files:
            content = await file.read()
            if len(content) > self.MAX_FILE_SIZE_BYTES:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Файл {file.filename} превышает 10 МБ",
                )
            stored_name = f"{uuid.uuid4().hex}.gz"
            file_path = self.STORAGE_DIR / stored_name
            compressed = gzip.compress(content, compresslevel=9)
            file_path.write_bytes(compressed)
            file_models.append(
                TaskFile(
                    original_name=file.filename or "file",
                    stored_name=stored_name,
                    content_type=file.content_type or "application/octet-stream",
                    size_bytes=len(content),
                )
            )
        return file_models

    async def create_task_with_files(
        self,
        *,
        title: str,
        description: str | None,
        status_value: str,
        priority_value: str,
        due_date: datetime | None,
        user_id: int,
        files: list,
        color: str | None = None,
        assignee_employee_id: int | None = None,
        project_id: int | None = None,
        assignee_employee_ids: list[int] | None = None,
        tags: list[str] | None = None,
        section: str | None = None,
    ) -> Task:
        file_models = await self._store_files(files)
        if assignee_employee_id is not None:
            await self._ensure_assignee_allowed(user_id=user_id, employee_id=int(assignee_employee_id))
        if project_id is not None:
            await self._ensure_project_allowed(user_id=user_id, project_id=int(project_id))
        normalized_ids = [int(v) for v in (assignee_employee_ids or [])]
        if normalized_ids and assignee_employee_id is None:
            assignee_employee_id = normalized_ids[0]

        effective_section = (section or "").strip() or "tasks"
        is_favorite = False
        if due_date is None and effective_section in (None, "", "tasks"):
            effective_section = "inbox"
            is_favorite = True
        if due_date is not None and effective_section == "inbox":
            effective_section = "tasks"

        task = Task(
            title=title,
            description=description,
            status=status_value,
            priority=priority_value,
            due_date=due_date,
            user_id=user_id,
            is_favorite=is_favorite,
            section=effective_section,
            color=color.strip() if color else None,
            assignee_employee_id=assignee_employee_id,
            project_id=project_id,
            attachments=file_models,
        )
        self.session.add(task)
        await self.session.flush()
        await self._set_task_assignees(task=task, user_id=user_id, employee_ids=normalized_ids)
        await self._set_task_tags(task=task, user_id=user_id, tags=tags or [])
        await self.session.commit()
        return await self.get_task(task_id=task.id, user_id=user_id)
