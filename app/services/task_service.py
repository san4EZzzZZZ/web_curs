import gzip
import uuid
from pathlib import Path

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.task import Task
from app.models.task_file import TaskFile
from app.schemas.task import TaskCreate, TaskUpdate


class TaskService:
    MAX_FILES_PER_TASK = 5
    MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024
    STORAGE_DIR = Path(__file__).resolve().parents[1] / "storage" / "task_files"

    def __init__(self, session: AsyncSession):
        self.session = session

    async def create_task(self, payload: TaskCreate, user_id: int) -> Task:
        data = payload.model_dump()
        if data.get("due_date") is None and data.get("section") in (None, "", "tasks"):
            data["section"] = "inbox"
            data["is_favorite"] = True
        if data.get("due_date") is not None and data.get("section") == "inbox":
            data["section"] = "tasks"
        task = Task(**data, user_id=user_id)
        self.session.add(task)
        await self.session.commit()
        await self.session.refresh(task)
        return task

    async def get_task(self, task_id: int, user_id: int) -> Task:
        query = select(Task).where(Task.id == task_id, Task.user_id == user_id)
        result = await self.session.execute(query)
        task = result.scalar_one_or_none()
        if task is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Task not found",
            )
        return task

    async def list_tasks(self, user_id: int) -> list[Task]:
        query = select(Task).where(Task.user_id == user_id).order_by(Task.id.desc())
        result = await self.session.execute(query)
        return list(result.scalars().all())

    async def update_task(self, task_id: int, payload: TaskUpdate, user_id: int) -> Task:
        task = await self.get_task(task_id=task_id, user_id=user_id)
        updates = payload.model_dump(exclude_unset=True)
        if "due_date" in updates:
            if updates["due_date"] is None:
                updates.setdefault("section", "inbox")
                updates.setdefault("is_favorite", True)
            elif task.section == "inbox":
                updates.setdefault("section", "tasks")
        for key, value in updates.items():
            setattr(task, key, value)
        await self.session.commit()
        await self.session.refresh(task)
        return task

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

        task = Task(
            title=title,
            description=description,
            status="todo",
            priority="medium",
            due_date=None,
            user_id=user_id,
            is_favorite=True,
            section="inbox",
            attachments=file_models,
        )
        self.session.add(task)
        await self.session.commit()
        await self.session.refresh(task)
        return task
