from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.models.user import User
from app.schemas.task import TaskCreate, TaskRead, TaskUpdate
from app.services.task_service import TaskService

router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.post("", response_model=TaskRead, status_code=status.HTTP_201_CREATED)
async def create_task(
    payload: TaskCreate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> TaskRead:
    service = TaskService(session)
    task = await service.create_task(payload=payload, user_id=current_user.id)
    return TaskRead.model_validate(task)


@router.post("/inbox", response_model=TaskRead, status_code=status.HTTP_201_CREATED)
async def create_inbox_task(
    title: str = Form(...),
    description: str = Form(default=""),
    color: str | None = Form(default=None),
    assignee_employee_id: int | None = Form(default=None),
    project_id: int | None = Form(default=None),
    assignee_employee_ids: str = Form(default=""),
    tags: str = Form(default=""),
    files: list[UploadFile] = File(default=[]),
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> TaskRead:
    service = TaskService(session)
    tag_list = [item.strip() for item in (tags or "").split(",") if item.strip()]
    assignee_ids_list = [int(item.strip()) for item in (assignee_employee_ids or "").split(",") if item.strip()]
    task = await service.create_inbox_task(
        title=title.strip(),
        description=description.strip() or None,
        user_id=current_user.id,
        files=files,
        color=color,
        assignee_employee_id=assignee_employee_id,
        project_id=project_id,
        assignee_employee_ids=assignee_ids_list,
        tags=tag_list,
    )
    return TaskRead.model_validate(task)


@router.get("", response_model=list[TaskRead])
async def list_tasks(
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> list[TaskRead]:
    service = TaskService(session)
    tasks = await service.list_tasks(user_id=current_user.id)
    return [TaskRead.model_validate(task) for task in tasks]


@router.get("/{task_id}", response_model=TaskRead)
async def get_task(
    task_id: int,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> TaskRead:
    service = TaskService(session)
    task = await service.get_task(task_id=task_id, user_id=current_user.id)
    return TaskRead.model_validate(task)


@router.patch("/{task_id}", response_model=TaskRead)
async def update_task(
    task_id: int,
    payload: TaskUpdate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> TaskRead:
    service = TaskService(session)
    task = await service.update_task(task_id=task_id, payload=payload, user_id=current_user.id)
    return TaskRead.model_validate(task)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_task(
    task_id: int,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> None:
    service = TaskService(session)
    await service.delete_task(task_id=task_id, user_id=current_user.id)
