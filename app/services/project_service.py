from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.project import Project
from app.schemas.project import ProjectCreate, ProjectUpdate


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ProjectService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list_projects(self, *, user_id: int) -> list[Project]:
        result = await self.session.execute(
            select(Project)
            .where(Project.user_id == user_id)
            .order_by(Project.created_at.asc(), Project.id.asc())
        )
        return list(result.scalars().all())

    async def get_project(self, *, project_id: int, user_id: int) -> Project:
        result = await self.session.execute(
            select(Project).where(Project.id == project_id, Project.user_id == user_id)
        )
        project = result.scalar_one_or_none()
        if project is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
        return project

    async def _validate_parent(self, *, parent_id: int | None, user_id: int, self_id: int | None = None) -> None:
        if parent_id is None:
            return
        if self_id is not None and parent_id == self_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Project cannot be its own parent")
        parent = await self.get_project(project_id=parent_id, user_id=user_id)

        # Prevent cyclic graph on update.
        if self_id is None:
            return
        cursor = parent
        while cursor.parent_id is not None:
            if cursor.parent_id == self_id:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Circular parent project relation")
            cursor = await self.get_project(project_id=cursor.parent_id, user_id=user_id)

    async def create_project(self, *, payload: ProjectCreate, user_id: int) -> Project:
        await self._validate_parent(parent_id=payload.parent_id, user_id=user_id)
        project = Project(
            name=payload.name.strip(),
            is_favorite=payload.is_favorite,
            parent_id=payload.parent_id,
            user_id=user_id,
            created_at=utcnow(),
        )
        self.session.add(project)
        await self.session.commit()
        await self.session.refresh(project)
        return project

    async def update_project(self, *, project_id: int, payload: ProjectUpdate, user_id: int) -> Project:
        project = await self.get_project(project_id=project_id, user_id=user_id)
        updates = payload.model_dump(exclude_unset=True)
        if "name" in updates and updates["name"] is not None:
            project.name = updates["name"].strip()
        if "is_favorite" in updates and updates["is_favorite"] is not None:
            project.is_favorite = bool(updates["is_favorite"])
        if "parent_id" in updates:
            await self._validate_parent(parent_id=updates["parent_id"], user_id=user_id, self_id=project.id)
            project.parent_id = updates["parent_id"]
        await self.session.commit()
        await self.session.refresh(project)
        return project

    async def delete_project(self, *, project_id: int, user_id: int) -> None:
        project = await self.get_project(project_id=project_id, user_id=user_id)
        await self.session.delete(project)
        await self.session.commit()
