from fastapi import APIRouter

from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.departments import router as departments_router
from app.api.v1.endpoints.employees import router as employees_router
from app.api.v1.endpoints.tasks import router as tasks_router
from app.api.v1.endpoints.boards import router as boards_router
from app.api.v1.endpoints.projects import router as projects_router
from app.api.v1.endpoints.task_meta import router as task_meta_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(tasks_router)
api_router.include_router(departments_router)
api_router.include_router(employees_router)
api_router.include_router(boards_router)
api_router.include_router(projects_router)
api_router.include_router(task_meta_router)
