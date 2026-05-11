from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.task import TaskPriority, TaskStatus

TaskWorkflowStatus = Literal["not_started", "in_progress", "postponed", "cancelled", "note"]


class TaskBase(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    status: TaskStatus = TaskStatus.TODO
    priority: TaskPriority = TaskPriority.MEDIUM
    due_date: datetime | None = None
    is_favorite: bool = False
    is_unread: bool = False
    section: str = "tasks"
    color: str | None = None
    assignee_employee_id: int | None = None
    project_id: int | None = None
    parent_task_id: int | None = None
    workflow_status: TaskWorkflowStatus = "not_started"
    assignee_employee_ids: list[int] = []
    tags: list[str] = []


class TaskCreate(TaskBase):
    pass


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    due_date: datetime | None = None
    color: str | None = None
    assignee_employee_id: int | None = None
    project_id: int | None = None
    parent_task_id: int | None = None
    workflow_status: TaskWorkflowStatus | None = None
    is_unread: bool | None = None
    assignee_employee_ids: list[int] | None = None
    tags: list[str] | None = None


class TaskFileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    original_name: str
    content_type: str
    size_bytes: int


class TaskRead(TaskBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    sort_order: int = 0
    attachments: list[TaskFileRead] = []


class TaskReorderBody(BaseModel):
    task_ids: list[int] = Field(min_length=1)
