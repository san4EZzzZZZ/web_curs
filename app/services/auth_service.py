from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.schemas.auth import EmailCheckResponse, TokenResponse, UserCreate, UserLogin, UserRead


class AuthService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def register(self, payload: UserCreate) -> TokenResponse:
        existing = await self.session.execute(select(User).where(User.email == payload.email))
        if existing.scalar_one_or_none() is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="User with this email already exists",
            )

        user = User(
            email=payload.email,
            full_name=payload.full_name.strip(),
            marketing_consent=payload.marketing_consent,
            hashed_password=hash_password(payload.password),
        )
        self.session.add(user)
        await self.session.commit()
        await self.session.refresh(user)

        return TokenResponse(access_token=create_access_token(user.id), user=UserRead.model_validate(user))

    async def check_email(self, email: str) -> EmailCheckResponse:
        existing = await self.session.execute(select(User).where(User.email == email))
        return EmailCheckResponse(exists=existing.scalar_one_or_none() is not None)

    async def login(self, payload: UserLogin) -> TokenResponse:
        result = await self.session.execute(select(User).where(User.email == payload.email))
        user = result.scalar_one_or_none()
        if user is None or not verify_password(payload.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )

        return TokenResponse(access_token=create_access_token(user.id), user=UserRead.model_validate(user))
