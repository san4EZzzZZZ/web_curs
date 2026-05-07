from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.department import Department
from app.models.employee import Employee
from app.models.employee_department import EmployeeDepartment
from app.services.department_service import DepartmentService


class EmployeeService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.departments = DepartmentService(session)

    async def list_employees(self, user_id: int) -> list[tuple[Employee, Department]]:
        default_department = await self.departments.ensure_default_department(user_id)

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
                    )
                    for employee_id in missing_ids
                ]
            )
            await self.session.commit()

        result = await self.session.execute(
            select(Employee, Department)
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

        default_department = await self.departments.ensure_default_department(user_id)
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

