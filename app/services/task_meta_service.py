from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.task_meta import TaskColorPreset, TaskLabelPreset
from app.schemas.task_meta import (
    ColorPresetCreate,
    ColorPresetUpdate,
    LabelPresetCreate,
    LabelPresetUpdate,
)


class TaskMetaService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list_labels(self, *, user_id: int) -> list[TaskLabelPreset]:
        result = await self.session.execute(
            select(TaskLabelPreset).where(TaskLabelPreset.user_id == user_id).order_by(TaskLabelPreset.id.asc())
        )
        return list(result.scalars().all())

    async def list_colors(self, *, user_id: int) -> list[TaskColorPreset]:
        result = await self.session.execute(
            select(TaskColorPreset).where(TaskColorPreset.user_id == user_id).order_by(TaskColorPreset.id.asc())
        )
        return list(result.scalars().all())

    async def create_label(self, *, payload: LabelPresetCreate, user_id: int) -> TaskLabelPreset:
        row = TaskLabelPreset(user_id=user_id, name=payload.name.strip(), color=payload.color.strip())
        self.session.add(row)
        await self.session.commit()
        await self.session.refresh(row)
        return row

    async def create_color(self, *, payload: ColorPresetCreate, user_id: int) -> TaskColorPreset:
        row = TaskColorPreset(user_id=user_id, name=payload.name.strip(), color=payload.color.strip())
        self.session.add(row)
        await self.session.commit()
        await self.session.refresh(row)
        return row

    async def update_label(self, *, label_id: int, payload: LabelPresetUpdate, user_id: int) -> TaskLabelPreset:
        result = await self.session.execute(
            select(TaskLabelPreset).where(TaskLabelPreset.id == label_id, TaskLabelPreset.user_id == user_id)
        )
        row = result.scalar_one_or_none()
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Label preset not found")
        updates = payload.model_dump(exclude_unset=True)
        if "name" in updates and updates["name"] is not None:
            row.name = updates["name"].strip()
        if "color" in updates and updates["color"] is not None:
            row.color = updates["color"].strip()
        await self.session.commit()
        await self.session.refresh(row)
        return row

    async def update_color(self, *, color_id: int, payload: ColorPresetUpdate, user_id: int) -> TaskColorPreset:
        result = await self.session.execute(
            select(TaskColorPreset).where(TaskColorPreset.id == color_id, TaskColorPreset.user_id == user_id)
        )
        row = result.scalar_one_or_none()
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Color preset not found")
        updates = payload.model_dump(exclude_unset=True)
        if "name" in updates and updates["name"] is not None:
            row.name = updates["name"].strip()
        if "color" in updates and updates["color"] is not None:
            row.color = updates["color"].strip()
        await self.session.commit()
        await self.session.refresh(row)
        return row

    async def delete_label(self, *, label_id: int, user_id: int) -> None:
        result = await self.session.execute(
            select(TaskLabelPreset).where(TaskLabelPreset.id == label_id, TaskLabelPreset.user_id == user_id)
        )
        row = result.scalar_one_or_none()
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Label preset not found")
        await self.session.delete(row)
        await self.session.commit()

    async def delete_color(self, *, color_id: int, user_id: int) -> None:
        result = await self.session.execute(
            select(TaskColorPreset).where(TaskColorPreset.id == color_id, TaskColorPreset.user_id == user_id)
        )
        row = result.scalar_one_or_none()
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Color preset not found")
        await self.session.delete(row)
        await self.session.commit()
