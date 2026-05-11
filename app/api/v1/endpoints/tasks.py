from datetime import datetime
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.models.user import User
from app.models.task import TaskPriority, TaskStatus
from app.schemas.task import TaskCreate, TaskRead, TaskReorderBody, TaskUpdate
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
    parent_task_id: int | None = Form(default=None),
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
        parent_task_id=parent_task_id,
    )
    return TaskRead.model_validate(task)


@router.post("/with-files", response_model=TaskRead, status_code=status.HTTP_201_CREATED)
async def create_task_with_files(
    title: str = Form(...),
    description: str = Form(default=""),
    status: str = Form(default="todo"),
    priority: str = Form(default="medium"),
    due_date: str | None = Form(default=None),
    section: str = Form(default="tasks"),
    color: str | None = Form(default=None),
    assignee_employee_id: int | None = Form(default=None),
    project_id: int | None = Form(default=None),
    parent_task_id: int | None = Form(default=None),
    assignee_employee_ids: str = Form(default=""),
    tags: str = Form(default=""),
    files: list[UploadFile] = File(default=[]),
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> TaskRead:
    try:
        status_enum = TaskStatus(str(status or "todo"))
        priority_enum = TaskPriority(str(priority or "medium"))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid task status or priority") from exc

    parsed_due_date = None
    if due_date:
        normalized = str(due_date).strip().replace("Z", "+00:00")
        try:
            parsed_due_date = datetime.fromisoformat(normalized)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid due_date") from exc

    service = TaskService(session)
    tag_list = [item.strip() for item in (tags or "").split(",") if item.strip()]
    assignee_ids_list = [int(item.strip()) for item in (assignee_employee_ids or "").split(",") if item.strip()]
    task = await service.create_task_with_files(
        title=title.strip(),
        description=description.strip() or None,
        status_value=status_enum.value,
        priority_value=priority_enum.value,
        due_date=parsed_due_date,
        section=section.strip() or "tasks",
        user_id=current_user.id,
        files=files,
        color=color,
        assignee_employee_id=assignee_employee_id,
        project_id=project_id,
        assignee_employee_ids=assignee_ids_list,
        tags=tag_list,
        parent_task_id=parent_task_id,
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


@router.post("/reorder", status_code=status.HTTP_204_NO_CONTENT)
async def reorder_tasks(
    payload: TaskReorderBody,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> None:
    service = TaskService(session)
    await service.reorder_tasks(user_id=current_user.id, ordered_ids=payload.task_ids)


@router.get("/{task_id}/files/{file_id}")
async def get_task_attachment(
    task_id: int,
    file_id: int,
    download: bool = Query(False, description="Скачать как вложение (Content-Disposition: attachment)"),
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> Response:
    service = TaskService(session)
    data, media_type, filename = await service.read_task_attachment(
        task_id=task_id,
        file_id=file_id,
        user_id=current_user.id,
    )
    safe_ascii = "".join((c if 32 <= ord(c) < 127 and c not in {'"', "\\"} else "_") for c in (filename or "file"))[:200] or "file"
    quoted = quote(filename or "file", safe="")
    previewable = (
        media_type.startswith("image/")
        or media_type == "application/pdf"
        or media_type.startswith("text/")
    )
    disposition = "attachment" if download or not previewable else "inline"
    content_disposition = f'{disposition}; filename="{safe_ascii}"; filename*=UTF-8\'\'{quoted}'
    return Response(
        content=data,
        media_type=media_type,
        headers={"Content-Disposition": content_disposition},
    )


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
