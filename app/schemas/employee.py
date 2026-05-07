from datetime import datetime

from pydantic import BaseModel, Field


class EmployeeCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=255)
    email: str = Field(min_length=5, max_length=255)


class EmployeeRead(BaseModel):
    id: int
    full_name: str
    email: str
    department_id: int
    department_name: str
    role: str = "employee"
    is_online: bool = False
    last_seen_at: datetime | None = None


class EmployeeDepartmentUpdate(BaseModel):
    department_id: int

