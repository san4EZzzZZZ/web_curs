from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.models.user import User
from app.schemas.task_meta import (
    ColorPresetCreate,
    ColorPresetRead,
    ColorPresetUpdate,
    LabelPresetCreate,
    LabelPresetRead,
    LabelPresetUpdate,
)
from app.services.task_meta_service import TaskMetaService

router = APIRouter(prefix="/task-meta", tags=["Task Meta"])


@router.get("/labels", response_model=list[LabelPresetRead])
async def list_label_presets(
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> list[LabelPresetRead]:
    service = TaskMetaService(session)
    rows = await service.list_labels(user_id=current_user.id)
    return [LabelPresetRead.model_validate(row) for row in rows]


@router.post("/labels", response_model=LabelPresetRead, status_code=status.HTTP_201_CREATED)
async def create_label_preset(
    payload: LabelPresetCreate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> LabelPresetRead:
    service = TaskMetaService(session)
    row = await service.create_label(payload=payload, user_id=current_user.id)
    return LabelPresetRead.model_validate(row)


@router.patch("/labels/{label_id}", response_model=LabelPresetRead)
async def update_label_preset(
    label_id: int,
    payload: LabelPresetUpdate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> LabelPresetRead:
    service = TaskMetaService(session)
    row = await service.update_label(label_id=label_id, payload=payload, user_id=current_user.id)
    return LabelPresetRead.model_validate(row)


@router.delete("/labels/{label_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_label_preset(
    label_id: int,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> None:
    service = TaskMetaService(session)
    await service.delete_label(label_id=label_id, user_id=current_user.id)


@router.get("/colors", response_model=list[ColorPresetRead])
async def list_color_presets(
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> list[ColorPresetRead]:
    service = TaskMetaService(session)
    rows = await service.list_colors(user_id=current_user.id)
    return [ColorPresetRead.model_validate(row) for row in rows]


@router.post("/colors", response_model=ColorPresetRead, status_code=status.HTTP_201_CREATED)
async def create_color_preset(
    payload: ColorPresetCreate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> ColorPresetRead:
    service = TaskMetaService(session)
    row = await service.create_color(payload=payload, user_id=current_user.id)
    return ColorPresetRead.model_validate(row)


@router.patch("/colors/{color_id}", response_model=ColorPresetRead)
async def update_color_preset(
    color_id: int,
    payload: ColorPresetUpdate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> ColorPresetRead:
    service = TaskMetaService(session)
    row = await service.update_color(color_id=color_id, payload=payload, user_id=current_user.id)
    return ColorPresetRead.model_validate(row)


@router.delete("/colors/{color_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_color_preset(
    color_id: int,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> None:
    service = TaskMetaService(session)
    await service.delete_color(color_id=color_id, user_id=current_user.id)
