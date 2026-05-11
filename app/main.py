from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.db.database import Base, engine
from app.models import (
    Board,
    BoardCard,
    BoardColumn,
    Department,
    Employee,
    EmployeeDepartment,
    InviteToken,
    Project,
    Task,
    TaskAssignee,
    TaskFile,
    TaskColorPreset,
    TaskLabelPreset,
    User,
)

settings = get_settings()

app = FastAPI(title=settings.app_name, debug=settings.debug)
app.include_router(api_router)

frontend_dir = Path(__file__).parent / "frontend"
# Serve built assets under the frontend base path.
assets_dir = frontend_dir / "assets"
if assets_dir.exists():
    app.mount("/frontend/assets", StaticFiles(directory=assets_dir), name="frontend-assets")


@app.on_event("startup")
async def on_startup() -> None:
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
        await connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name VARCHAR(255) NOT NULL DEFAULT ''"))
        await connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS marketing_consent BOOLEAN NOT NULL DEFAULT FALSE"))
        await connection.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS is_favorite BOOLEAN NOT NULL DEFAULT FALSE"))
        await connection.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS section VARCHAR(50) NOT NULL DEFAULT 'tasks'"))
        await connection.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS color VARCHAR(32)"))
        await connection.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS assignee_employee_id INTEGER"))
        await connection.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS project_id INTEGER"))
        await connection.execute(
            text(
                """
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1
                        FROM pg_constraint
                        WHERE conname = 'fk_tasks_project_id_projects'
                    ) THEN
                        ALTER TABLE tasks
                        ADD CONSTRAINT fk_tasks_project_id_projects
                        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL;
                    END IF;
                END
                $$;
                """
            )
        )
        await connection.execute(text("ALTER TABLE employee_departments ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'member'"))
        await connection.execute(text("ALTER TABLE projects ADD COLUMN IF NOT EXISTS is_favorite BOOLEAN NOT NULL DEFAULT FALSE"))
        await connection.execute(text("ALTER TABLE projects ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()"))
        await connection.execute(text("ALTER TABLE projects ADD COLUMN IF NOT EXISTS parent_id INTEGER"))
        await connection.execute(
            text(
                """
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1
                        FROM pg_constraint
                        WHERE conname = 'fk_projects_parent_id_projects'
                    ) THEN
                        ALTER TABLE projects
                        ADD CONSTRAINT fk_projects_parent_id_projects
                        FOREIGN KEY (parent_id) REFERENCES projects(id) ON DELETE CASCADE;
                    END IF;
                END
                $$;
                """
            )
        )
        await connection.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS workflow_status VARCHAR(32) NOT NULL DEFAULT 'not_started'"))
        await connection.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0"))
        await connection.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS parent_task_id INTEGER"))
        await connection.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS is_unread BOOLEAN NOT NULL DEFAULT FALSE"))
        await connection.execute(
            text(
                """
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1 FROM pg_constraint WHERE conname = 'fk_tasks_parent_task_id_tasks'
                    ) THEN
                        ALTER TABLE tasks
                        ADD CONSTRAINT fk_tasks_parent_task_id_tasks
                        FOREIGN KEY (parent_task_id) REFERENCES tasks(id) ON DELETE CASCADE;
                    END IF;
                END
                $$;
                """
            )
        )
        await connection.execute(
            text(
                """
                UPDATE tasks
                SET workflow_status = 'in_progress'
                WHERE status::text = 'in_progress'
                  AND workflow_status = 'not_started';
                """
            )
        )
        await connection.execute(
            text(
                """
                UPDATE tasks AS t
                SET sort_order = sq.rn * 10
                FROM (
                    SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY id DESC) AS rn
                    FROM tasks
                ) AS sq
                WHERE t.id = sq.id AND t.sort_order = 0;
                """
            )
        )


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
@app.get("/frontend", include_in_schema=False)
@app.get("/frontend/", include_in_schema=False)
@app.get("/frontend/{full_path:path}", include_in_schema=False)
async def spa_routes(full_path: str = "") -> FileResponse:
    # If someone requests an asset via /frontend/*, try to serve it directly.
    if full_path.startswith("assets/"):
        asset_path = frontend_dir / full_path
        if asset_path.exists() and asset_path.is_file():
            return FileResponse(asset_path)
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
