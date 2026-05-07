from fastapi import HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.department import Department


class DepartmentService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def ensure_default_department(self, user_id: int) -> Department:
        result = await self.session.execute(
            select(Department).where(Department.user_id == user_id, Department.is_default.is_(True))
        )
        department = result.scalar_one_or_none()
        if department is not None:
            return department

        department = Department(user_id=user_id, name="Без отдела", is_default=True)
        self.session.add(department)
        await self.session.commit()
        await self.session.refresh(department)
        return department

    async def list_departments(self, user_id: int) -> list[Department]:
        await self.ensure_default_department(user_id)
        result = await self.session.execute(
            select(Department)
            .where(Department.user_id == user_id)
            .order_by(desc(Department.is_default), Department.created_at.asc(), Department.id.asc())
        )
        return list(result.scalars().all())

    async def create_department(self, user_id: int, name: str) -> Department:
        clean = (name or "").strip()
        if not clean:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Название отдела обязательно")

        await self.ensure_default_department(user_id)
        existing = await self.session.execute(
            select(Department).where(Department.user_id == user_id, Department.name == clean)
        )
        if existing.scalar_one_or_none() is not None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Отдел с таким названием уже существует")

        department = Department(user_id=user_id, name=clean, is_default=False)
        self.session.add(department)
        await self.session.commit()
        await self.session.refresh(department)
        return department

