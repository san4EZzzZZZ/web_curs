from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.department import Department
from app.models.employee import Employee
from app.models.employee_department import EmployeeDepartment
from app.models.user import User
from app.services.department_service import DepartmentService


class EmployeeService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.departments = DepartmentService(session)

    @staticmethod
    def _normalize_role(value: str | None) -> str | None:
        if value is None:
            return None
        raw = str(value).strip().lower()
        allowed = {"member", "admin", "owner"}
        return raw if raw in allowed else None

    async def _ensure_owner_membership(self, user_id: int) -> None:
        user = await self.session.get(User, user_id)
        if user is None:
            return

        default_department = await self.departments.ensure_default_department(user_id)
        email = (user.email or "").strip().lower()
        if not email:
            return

        existing_employee_result = await self.session.execute(select(Employee).where(Employee.email == email))
        employee = existing_employee_result.scalar_one_or_none()
        if employee is None:
            employee = Employee(email=email, full_name=(user.full_name or "").strip())
            self.session.add(employee)
            await self.session.commit()
            await self.session.refresh(employee)

        mapping_result = await self.session.execute(
            select(EmployeeDepartment).where(
                EmployeeDepartment.user_id == user_id,
                EmployeeDepartment.employee_id == employee.id,
            )
        )
        mapping = mapping_result.scalar_one_or_none()
        if mapping is None:
            self.session.add(
                EmployeeDepartment(
                    user_id=user_id,
                    employee_id=employee.id,
                    department_id=default_department.id,
                    role="owner",
                )
            )
        else:
            mapping.role = "owner"
            if mapping.department_id is None:
                mapping.department_id = default_department.id
        await self.session.commit()

    async def list_employees(self, user_id: int) -> list[tuple[Employee, Department, str]]:
        default_department = await self.departments.ensure_default_department(user_id)
        await self._ensure_owner_membership(user_id)

        employee_ids_result = await self.session.execute(select(Employee.id))
        employee_ids = list(employee_ids_result.scalars().all())
        if not employee_ids:
            return []

        mapped_ids_result = await self.session.execute(
            select(EmployeeDepartment.employee_id).where(EmployeeDepartment.user_id == user_id)
        )
        mapped_ids = set(mapped_ids_result.scalars().all())
        missing_ids = [employee_id for employee_id in employee_ids if employee_id not in mapped_ids]
        if missing_ids:
            self.session.add_all(
                [
                    EmployeeDepartment(
                        user_id=user_id,
                        employee_id=employee_id,
                        department_id=default_department.id,
                        role="member",
                    )
                    for employee_id in missing_ids
                ]
            )
            await self.session.commit()

        result = await self.session.execute(
            select(Employee, Department, EmployeeDepartment.role)
            .join(EmployeeDepartment, EmployeeDepartment.employee_id == Employee.id)
            .join(Department, Department.id == EmployeeDepartment.department_id)
            .where(EmployeeDepartment.user_id == user_id)
            .order_by(Employee.full_name.asc(), Employee.email.asc(), Employee.id.asc())
        )
        return list(result.all())

    async def create_employee(self, user_id: int, full_name: str, email: str) -> tuple[Employee, Department]:
        clean_email = (email or "").strip().lower()
        clean_name = (full_name or "").strip()
        if not clean_email:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Email обязателен")
        if not clean_name:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Имя обязательно")

        existing_employee_result = await self.session.execute(select(Employee).where(Employee.email == clean_email))
        employee = existing_employee_result.scalar_one_or_none()
        if employee is None:
            employee = Employee(email=clean_email, full_name=clean_name)
            self.session.add(employee)
            await self.session.commit()
            await self.session.refresh(employee)
        else:
            if clean_name and employee.full_name != clean_name:
                employee.full_name = clean_name
                await self.session.commit()

        default_department = await self.departments.ensure_default_department(user_id)
        await self._ensure_owner_membership(user_id)
        existing_map_result = await self.session.execute(
            select(EmployeeDepartment).where(
                EmployeeDepartment.user_id == user_id,
                EmployeeDepartment.employee_id == employee.id,
            )
        )
        mapping = existing_map_result.scalar_one_or_none()
        if mapping is None:
            self.session.add(
                EmployeeDepartment(
                    user_id=user_id,
                    employee_id=employee.id,
                    department_id=default_department.id,
                    role="member",
                )
            )
        else:
            mapping.department_id = default_department.id
        await self.session.commit()
        return employee, default_department

    async def update_employee_department(
        self,
        user_id: int,
        employee_id: int,
        department_id: int,
    ) -> None:
        employee = await self.session.get(Employee, employee_id)
        if employee is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Сотрудник не найден")

        department_result = await self.session.execute(
            select(Department).where(Department.id == department_id, Department.user_id == user_id)
        )
        department = department_result.scalar_one_or_none()
        if department is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Отдел не найден")

        existing_map_result = await self.session.execute(
            select(EmployeeDepartment).where(
                EmployeeDepartment.user_id == user_id,
                EmployeeDepartment.employee_id == employee_id,
            )
        )
        mapping = existing_map_result.scalar_one_or_none()
        if mapping is None:
            self.session.add(
                EmployeeDepartment(
                    user_id=user_id,
                    employee_id=employee_id,
                    department_id=department_id,
                )
            )
        else:
            mapping.department_id = department_id
        await self.session.commit()

    async def update_employee(self, employee_id: int, full_name: str) -> Employee:
        employee = await self.session.get(Employee, employee_id)
        if employee is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Сотрудник не найден")
        clean_name = (full_name or "").strip()
        if len(clean_name) < 2:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Имя слишком короткое")
        employee.full_name = clean_name
        await self.session.commit()
        await self.session.refresh(employee)
        return employee

    async def update_membership(
        self,
        user_id: int,
        employee_id: int,
        department_id: int | None = None,
        role: str | None = None,
    ) -> None:
        await self._ensure_owner_membership(user_id)

        employee = await self.session.get(Employee, employee_id)
        if employee is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Сотрудник не найден")

        mapping_result = await self.session.execute(
            select(EmployeeDepartment).where(
                EmployeeDepartment.user_id == user_id,
                EmployeeDepartment.employee_id == employee_id,
            )
        )
        mapping = mapping_result.scalar_one_or_none()
        if mapping is None:
            default_department = await self.departments.ensure_default_department(user_id)
            mapping = EmployeeDepartment(
                user_id=user_id,
                employee_id=employee_id,
                department_id=default_department.id,
                role="member",
            )
            self.session.add(mapping)

        if department_id is not None:
            department_result = await self.session.execute(
                select(Department).where(Department.id == department_id, Department.user_id == user_id)
            )
            if department_result.scalar_one_or_none() is None:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Отдел не найден")
            mapping.department_id = department_id

        normalized_role = self._normalize_role(role)
        if normalized_role is not None:
            if mapping.role == "owner" and normalized_role != "owner":
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Роль владельца изменить нельзя")
            mapping.role = normalized_role

        await self.session.commit()

    async def delete_employee_for_user(self, user_id: int, employee_id: int) -> None:
        await self._ensure_owner_membership(user_id)

        mapping_result = await self.session.execute(
            select(EmployeeDepartment).where(
                EmployeeDepartment.user_id == user_id,
                EmployeeDepartment.employee_id == employee_id,
            )
        )
        mapping = mapping_result.scalar_one_or_none()
        if mapping is None:
            return
        if mapping.role == "owner":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Владельца удалить нельзя")

        await self.session.execute(
            delete(EmployeeDepartment).where(
                EmployeeDepartment.user_id == user_id,
                EmployeeDepartment.employee_id == employee_id,
            )
        )
        await self.session.commit()

        remaining_result = await self.session.execute(
            select(func.count())
            .select_from(EmployeeDepartment)
            .where(EmployeeDepartment.employee_id == employee_id)
        )
        remaining = int(remaining_result.scalar_one() or 0)
        if remaining == 0:
            employee = await self.session.get(Employee, employee_id)
            if employee is not None:
                await self.session.delete(employee)
                await self.session.commit()
