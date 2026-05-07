from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.models.user import User
from app.schemas.employee import EmployeeCreate, EmployeeMembershipUpdate, EmployeeRead, EmployeeUpdate
from app.services.auth_service import AuthService
from app.services.employee_service import EmployeeService
from sqlalchemy import select
from app.core.config import get_settings

settings = get_settings()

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
            role=role or "member",
        )
        for employee, department, role in rows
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

    invitation_sent = False
    existing_user = await session.execute(select(User).where(User.email == employee.email))
    if existing_user.scalar_one_or_none() is None:
        auth = AuthService(session)
        raw_token = await auth.create_invite(
            inviter_user_id=current_user.id,
            email=employee.email,
            full_name=employee.full_name,
        )
        base_url = auth._resolve_frontend_base_url(None)
        invite_link = f"{base_url}/register?invite={raw_token}"
        auth.send_invite_email(
            employee.email,
            employee.full_name,
            invite_link,
            expires_hours=settings.reset_token_expire_hours,
        )
        invitation_sent = True

    return EmployeeRead(
        id=employee.id,
        full_name=employee.full_name,
        email=employee.email,
        department_id=department.id,
        department_name=department.name,
        role="member",
        invitation_sent=invitation_sent,
    )


@router.patch("/{employee_id}", response_model=EmployeeRead)
async def update_employee(
    employee_id: int,
    payload: EmployeeUpdate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> EmployeeRead:
    service = EmployeeService(session)
    employee = await service.update_employee(employee_id=employee_id, full_name=payload.full_name)
    # Return latest membership info for current user.
    rows = await service.list_employees(user_id=current_user.id)
    current = next((row for row in rows if row[0].id == employee_id), None)
    if current is None:
        return EmployeeRead(
            id=employee.id,
            full_name=employee.full_name,
            email=employee.email,
            department_id=0,
            department_name="",
            role="member",
        )
    _, department, role = current
    return EmployeeRead(
        id=employee.id,
        full_name=employee.full_name,
        email=employee.email,
        department_id=department.id,
        department_name=department.name,
        role=role or "member",
    )


@router.patch("/{employee_id}/membership", status_code=status.HTTP_204_NO_CONTENT)
async def update_employee_membership(
    employee_id: int,
    payload: EmployeeMembershipUpdate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> None:
    service = EmployeeService(session)
    await service.update_membership(
        user_id=current_user.id,
        employee_id=employee_id,
        department_id=payload.department_id,
        role=payload.role,
    )


@router.delete("/{employee_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_employee(
    employee_id: int,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> None:
    service = EmployeeService(session)
    await service.delete_employee_for_user(user_id=current_user.id, employee_id=employee_id)
