from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.models.user import User
from app.schemas.employee import EmployeeCreate, EmployeeDepartmentUpdate, EmployeeRead
from app.services.employee_service import EmployeeService

router = APIRouter(prefix="/employees", tags=["Employees"])


@router.get("", response_model=list[EmployeeRead])
async def list_employees(
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> list[EmployeeRead]:
    service = EmployeeService(session)
    rows = await service.list_employees(user_id=current_user.id)
    return [
        EmployeeRead(
            id=employee.id,
            full_name=employee.full_name,
            email=employee.email,
            department_id=department.id,
            department_name=department.name,
        )
        for employee, department in rows
    ]


@router.post("", response_model=EmployeeRead, status_code=status.HTTP_201_CREATED)
async def create_employee(
    payload: EmployeeCreate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> EmployeeRead:
    service = EmployeeService(session)
    employee, department = await service.create_employee(
        user_id=current_user.id,
        full_name=payload.full_name,
        email=payload.email,
    )
    return EmployeeRead(
        id=employee.id,
        full_name=employee.full_name,
        email=employee.email,
        department_id=department.id,
        department_name=department.name,
    )


@router.patch("/{employee_id}/department", status_code=status.HTTP_204_NO_CONTENT)
async def update_employee_department(
    employee_id: int,
    payload: EmployeeDepartmentUpdate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> None:
    service = EmployeeService(session)
    await service.update_employee_department(
        user_id=current_user.id,
        employee_id=employee_id,
        department_id=payload.department_id,
    )

