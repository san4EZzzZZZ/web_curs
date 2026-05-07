from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.models.user import User
from app.schemas.department import DepartmentCreate, DepartmentRead
from app.services.department_service import DepartmentService

router = APIRouter(prefix="/departments", tags=["Departments"])


@router.get("", response_model=list[DepartmentRead])
async def list_departments(
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> list[DepartmentRead]:
    service = DepartmentService(session)
    items = await service.list_departments(user_id=current_user.id)
    return [DepartmentRead.model_validate(item) for item in items]


@router.post("", response_model=DepartmentRead, status_code=status.HTTP_201_CREATED)
async def create_department(
    payload: DepartmentCreate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> DepartmentRead:
    service = DepartmentService(session)
    item = await service.create_department(user_id=current_user.id, name=payload.name)
    return DepartmentRead.model_validate(item)

