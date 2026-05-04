from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.task import Task
from app.schemas.task import TaskCreate, TaskUpdate


class TaskService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create_task(self, payload: TaskCreate, user_id: int) -> Task:
        task = Task(**payload.model_dump(), user_id=user_id)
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
        for key, value in payload.model_dump(exclude_unset=True).items():
            setattr(task, key, value)
        await self.session.commit()
        await self.session.refresh(task)
        return task

    async def delete_task(self, task_id: int, user_id: int) -> None:
        task = await self.get_task(task_id=task_id, user_id=user_id)
        await self.session.delete(task)
        await self.session.commit()
