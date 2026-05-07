from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.models.user import User
from app.schemas.auth import (
    EmailCheckRequest,
    EmailCheckResponse,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    ResetPasswordRequest,
    ResetPasswordResponse,
    TokenResponse,
    UserCreate,
    UserLogin,
    UserRead,
    UserUpdate,
)
from app.schemas.invite import InviteRegisterRequest, InviteResolveResponse
from app.services.auth_service import AuthService
from app.models.employee import Employee
from sqlalchemy import select

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: UserCreate,
    session: AsyncSession = Depends(get_db_session),
) -> TokenResponse:
    service = AuthService(session)
    return await service.register(payload)


@router.post("/login", response_model=TokenResponse)
async def login(
    payload: UserLogin,
    session: AsyncSession = Depends(get_db_session),
) -> TokenResponse:
    service = AuthService(session)
    return await service.login(payload)


@router.post("/check-email", response_model=EmailCheckResponse)
async def check_email(
    payload: EmailCheckRequest,
    session: AsyncSession = Depends(get_db_session),
) -> EmailCheckResponse:
    service = AuthService(session)
    return await service.check_email(str(payload.email))


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
async def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    session: AsyncSession = Depends(get_db_session),
) -> ForgotPasswordResponse:
    service = AuthService(session)
    frontend_base_url = (
        request.headers.get("referer")
        or request.headers.get("origin")
        or None
    )
    return await service.forgot_password(str(payload.email), frontend_base_url=frontend_base_url)


@router.post("/reset-password", response_model=ResetPasswordResponse)
async def reset_password(
    payload: ResetPasswordRequest,
    session: AsyncSession = Depends(get_db_session),
) -> ResetPasswordResponse:
    service = AuthService(session)
    return await service.reset_password(token=payload.token, password=payload.password)


@router.get("/me", response_model=UserRead)
async def get_me(current_user: User = Depends(get_current_user)) -> UserRead:
    return UserRead.model_validate(current_user)


@router.patch("/me", response_model=UserRead)
async def update_me(
    payload: UserUpdate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> UserRead:
    current_user.full_name = payload.full_name.strip()
    session.add(current_user)

    # Keep owner entry in common employees base in sync.
    result = await session.execute(select(Employee).where(Employee.email == current_user.email))
    employee = result.scalar_one_or_none()
    if employee is not None:
        employee.full_name = current_user.full_name
        session.add(employee)

    await session.commit()
    await session.refresh(current_user)
    return UserRead.model_validate(current_user)


@router.get("/invites/resolve", response_model=InviteResolveResponse)
async def resolve_invite(
    token: str,
    session: AsyncSession = Depends(get_db_session),
) -> InviteResolveResponse:
    service = AuthService(session)
    record = await service.resolve_invite(token)
    return InviteResolveResponse(email=record.email, full_name=record.full_name or "")


@router.post("/invites/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register_from_invite(
    payload: InviteRegisterRequest,
    session: AsyncSession = Depends(get_db_session),
) -> TokenResponse:
    service = AuthService(session)
    return await service.register_from_invite(
        token=payload.token,
        password=payload.password,
        marketing_consent=payload.marketing_consent,
    )
