from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.db.database import Base, engine
from app.models import Department, Employee, EmployeeDepartment, Task, TaskFile, User

settings = get_settings()

app = FastAPI(title=settings.app_name, debug=settings.debug)
app.include_router(api_router)

frontend_dir = Path(__file__).parent / "frontend"
app.mount("/frontend", StaticFiles(directory=frontend_dir), name="frontend")


@app.on_event("startup")
async def on_startup() -> None:
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
        await connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name VARCHAR(255) NOT NULL DEFAULT ''"))
        await connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS marketing_consent BOOLEAN NOT NULL DEFAULT FALSE"))
        await connection.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS is_favorite BOOLEAN NOT NULL DEFAULT FALSE"))
        await connection.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS section VARCHAR(50) NOT NULL DEFAULT 'tasks'"))
        await connection.execute(text("ALTER TABLE employee_departments ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'member'"))


def frontend_index() -> FileResponse:
    return FileResponse(frontend_dir / "index.html")


@app.get("/", include_in_schema=False)
async def root() -> FileResponse:
    return frontend_index()


@app.get("/login", include_in_schema=False)
@app.get("/register", include_in_schema=False)
@app.get("/app", include_in_schema=False)
@app.get("/offer", include_in_schema=False)
@app.get("/privacy", include_in_schema=False)
@app.get("/forgot-password", include_in_schema=False)
@app.get("/reset-password", include_in_schema=False)
async def spa_routes() -> FileResponse:
    return frontend_index()


@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.exception_handler(Exception)
async def unhandled_exception_handler(_: Request, __: Exception) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal server error"},
    )
