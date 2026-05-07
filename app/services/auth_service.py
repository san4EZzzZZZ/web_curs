from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from secrets import token_urlsafe
import smtplib
from urllib.parse import urlparse

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.security import create_access_token, hash_invite_token, hash_password, hash_reset_token, verify_password
from app.models.invite_token import InviteToken
from app.models.password_reset_token import PasswordResetToken
from app.models.user import User
from app.models.department import Department
from app.models.employee import Employee
from app.models.employee_department import EmployeeDepartment
from app.schemas.auth import (
    EmailCheckResponse,
    ForgotPasswordResponse,
    ResetPasswordResponse,
    TokenResponse,
    UserCreate,
    UserLogin,
    UserRead,
)

settings = get_settings()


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

        # Default department for this user ("Без отдела").
        default_department = Department(user_id=user.id, name="Без отдела", is_default=True)
        self.session.add(default_department)
        await self.session.commit()
        await self.session.refresh(default_department)

        # Ensure owner is also present in the common employees base and linked to the default department.
        email = (user.email or "").strip().lower()
        existing_employee = await self.session.execute(select(Employee).where(Employee.email == email))
        employee = existing_employee.scalar_one_or_none()
        if employee is None:
            employee = Employee(email=email, full_name=user.full_name.strip())
            self.session.add(employee)
            await self.session.commit()
            await self.session.refresh(employee)

        self.session.add(
            EmployeeDepartment(
                user_id=user.id,
                employee_id=employee.id,
                department_id=default_department.id,
                role="owner",
            )
        )
        await self.session.commit()

        return TokenResponse(access_token=create_access_token(user.id), user=UserRead.model_validate(user))

    async def check_email(self, email: str) -> EmailCheckResponse:
        existing = await self.session.execute(select(User).where(User.email == email))
        return EmailCheckResponse(exists=existing.scalar_one_or_none() is not None)

    async def forgot_password(self, email: str, frontend_base_url: str | None = None) -> ForgotPasswordResponse:
        result = await self.session.execute(select(User).where(User.email == email))
        user = result.scalar_one_or_none()

        # Return identical response to avoid account enumeration.
        generic = ForgotPasswordResponse(
            detail="Если такой аккаунт существует, вам будет отправлена ссылка на восстановление пароля."
        )

        if user is None:
            return generic

        now = datetime.now(timezone.utc)
        # Invalidate all previous active reset links for this user.
        previous_tokens = await self.session.execute(
            select(PasswordResetToken).where(
                PasswordResetToken.user_id == user.id,
                PasswordResetToken.is_active.is_(True),
                PasswordResetToken.used_at.is_(None),
            )
        )
        for item in previous_tokens.scalars().all():
            item.is_active = False

        raw_token = token_urlsafe(48)
        token_hash = hash_reset_token(raw_token)
        expires_at = now + timedelta(hours=settings.reset_token_expire_hours)
        reset_token = PasswordResetToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=expires_at,
            is_active=True,
        )
        self.session.add(reset_token)
        await self.session.commit()

        base_url = self._resolve_frontend_base_url(frontend_base_url)
        reset_link = f"{base_url}/reset-password?token={raw_token}"
        self._send_reset_email(user.email, user.full_name, reset_link, settings.reset_token_expire_hours)
        return generic

    async def reset_password(self, token: str, password: str) -> ResetPasswordResponse:
        token_hash = hash_reset_token(token)
        now = datetime.now(timezone.utc)
        result = await self.session.execute(
            select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)
        )
        reset_record = result.scalar_one_or_none()
        if (
            reset_record is None
            or not reset_record.is_active
            or reset_record.used_at is not None
            or reset_record.expires_at < now
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ссылка для восстановления недействительна или истекла",
            )

        user = await self.session.get(User, reset_record.user_id)
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ссылка для восстановления недействительна или истекла",
            )

        user.hashed_password = hash_password(password)
        reset_record.used_at = now
        reset_record.is_active = False
        await self.session.commit()
        return ResetPasswordResponse(detail="Пароль успешно обновлен")

    async def login(self, payload: UserLogin) -> TokenResponse:
        result = await self.session.execute(select(User).where(User.email == payload.email))
        user = result.scalar_one_or_none()
        if user is None or not verify_password(payload.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )

        return TokenResponse(access_token=create_access_token(user.id), user=UserRead.model_validate(user))

    async def create_invite(self, inviter_user_id: int, email: str, full_name: str) -> str:
        clean_email = (email or "").strip().lower()
        clean_name = (full_name or "").strip()
        if not clean_email:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Email обязателен")

        now = datetime.now(timezone.utc)
        # Invalidate previous active invites for this email.
        previous = await self.session.execute(
            select(InviteToken).where(
                InviteToken.email == clean_email,
                InviteToken.is_active.is_(True),
                InviteToken.used_at.is_(None),
            )
        )
        for item in previous.scalars().all():
            item.is_active = False

        raw_token = token_urlsafe(48)
        token_hash = hash_invite_token(raw_token)
        expires_at = now + timedelta(hours=settings.reset_token_expire_hours)
        record = InviteToken(
            inviter_user_id=inviter_user_id,
            email=clean_email,
            full_name=clean_name,
            token_hash=token_hash,
            expires_at=expires_at,
            is_active=True,
        )
        self.session.add(record)
        await self.session.commit()
        return raw_token

    async def resolve_invite(self, token: str) -> InviteToken:
        token_hash = hash_invite_token(token)
        now = datetime.now(timezone.utc)
        result = await self.session.execute(select(InviteToken).where(InviteToken.token_hash == token_hash))
        record = result.scalar_one_or_none()
        if (
            record is None
            or not record.is_active
            or record.used_at is not None
            or record.expires_at < now
        ):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Приглашение недействительно или истекло")
        return record

    async def register_from_invite(self, token: str, password: str, marketing_consent: bool) -> TokenResponse:
        invite = await self.resolve_invite(token)

        existing = await self.session.execute(select(User).where(User.email == invite.email))
        if existing.scalar_one_or_none() is not None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Пользователь с таким email уже существует")

        user = User(
            email=invite.email,
            full_name=(invite.full_name or "").strip(),
            marketing_consent=marketing_consent,
            hashed_password=hash_password(password),
        )
        self.session.add(user)
        await self.session.commit()
        await self.session.refresh(user)

        invite.used_at = datetime.now(timezone.utc)
        invite.is_active = False
        await self.session.commit()

        # Default department + owner membership.
        default_department = Department(user_id=user.id, name="Без отдела", is_default=True)
        self.session.add(default_department)
        await self.session.commit()
        await self.session.refresh(default_department)

        email = (user.email or "").strip().lower()
        existing_employee = await self.session.execute(select(Employee).where(Employee.email == email))
        employee = existing_employee.scalar_one_or_none()
        if employee is None:
            employee = Employee(email=email, full_name=user.full_name.strip())
            self.session.add(employee)
            await self.session.commit()
            await self.session.refresh(employee)

        self.session.add(
            EmployeeDepartment(
                user_id=user.id,
                employee_id=employee.id,
                department_id=default_department.id,
                role="owner",
            )
        )
        await self.session.commit()

        return TokenResponse(access_token=create_access_token(user.id), user=UserRead.model_validate(user))

    def _send_reset_email(self, recipient: str, full_name: str, reset_link: str, expires_hours: int) -> None:
        if not settings.smtp_user or not settings.smtp_password:
            return

        msg = EmailMessage()
        msg["Subject"] = "Восстановление пароля Ticklt"
        msg["From"] = f"{settings.smtp_from_name} <{settings.smtp_from_email or settings.smtp_user}>"
        msg["To"] = recipient

        safe_name = full_name.strip() if full_name else "пользователь"
        msg.set_content(
            f"Здравствуйте, {safe_name}!\n\n"
            f"Чтобы восстановить пароль, перейдите по ссылке:\n{reset_link}\n\n"
            f"Ссылка действует {expires_hours} часов и может быть использована только один раз.\n"
            "Если вы не запрашивали восстановление пароля, просто проигнорируйте это письмо."
        )
        msg.add_alternative(
            f"""
            <html>
              <body style="font-family:Arial,sans-serif;background:#f7f3ec;padding:20px;color:#191510;">
                <div style="max-width:560px;margin:0 auto;background:#fffaf2;border:1px solid #d7cdbb;border-radius:14px;padding:24px;">
                  <h2 style="margin:0 0 12px 0;">Восстановление пароля Ticklt</h2>
                  <p style="margin:0 0 10px 0;">Здравствуйте, {safe_name}!</p>
                  <p style="margin:0 0 16px 0;">Нажмите кнопку ниже, чтобы восстановить пароль.</p>
                  <p style="margin:0 0 18px 0;">
                    <a href="{reset_link}" style="display:inline-block;background:#1057ff;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:700;">
                      Восстановить пароль
                    </a>
                  </p>
                  <p style="margin:0 0 6px 0;color:#5f584d;">Ссылка действует {expires_hours} часов и работает только один раз.</p>
                  <p style="margin:0;color:#5f584d;">Если вы не запрашивали восстановление, просто проигнорируйте это письмо.</p>
                </div>
              </body>
            </html>
            """,
            subtype="html",
        )

        if settings.smtp_use_ssl:
            with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
                smtp.login(settings.smtp_user, settings.smtp_password)
                smtp.send_message(msg)
        else:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
                smtp.starttls()
                smtp.login(settings.smtp_user, settings.smtp_password)
                smtp.send_message(msg)

    def send_invite_email(self, recipient: str, full_name: str, invite_link: str, expires_hours: int) -> None:
        if not settings.smtp_user or not settings.smtp_password:
            return

        msg = EmailMessage()
        msg["Subject"] = "Приглашение в Ticklt"
        msg["From"] = f"{settings.smtp_from_name} <{settings.smtp_from_email or settings.smtp_user}>"
        msg["To"] = recipient

        safe_name = full_name.strip() if full_name else "пользователь"
        msg.set_content(
            f"Здравствуйте, {safe_name}!\n\n"
            f"Вас пригласили в Ticklt. Чтобы зарегистрироваться, перейдите по ссылке:\n{invite_link}\n\n"
            f"Ссылка действует {expires_hours} часов и может быть использована только один раз."
        )
        msg.add_alternative(
            f"""
            <html>
              <body style="font-family:Arial,sans-serif;background:#f7f3ec;padding:20px;color:#191510;">
                <div style="max-width:560px;margin:0 auto;background:#fffaf2;border:1px solid #d7cdbb;border-radius:14px;padding:24px;">
                  <h2 style="margin:0 0 12px 0;">Приглашение в Ticklt</h2>
                  <p style="margin:0 0 10px 0;">Здравствуйте, {safe_name}!</p>
                  <p style="margin:0 0 16px 0;">Нажмите кнопку ниже, чтобы завершить регистрацию.</p>
                  <p style="margin:0 0 18px 0;">
                    <a href="{invite_link}" style="display:inline-block;background:#ff6f3c;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:700;">
                      Зарегистрироваться
                    </a>
                  </p>
                  <p style="margin:0;color:#5f584d;">Ссылка действует {expires_hours} часов и работает только один раз.</p>
                </div>
              </body>
            </html>
            """,
            subtype="html",
        )

        if settings.smtp_use_ssl:
            with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
                smtp.login(settings.smtp_user, settings.smtp_password)
                smtp.send_message(msg)
        else:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
                smtp.starttls()
                smtp.login(settings.smtp_user, settings.smtp_password)
                smtp.send_message(msg)

    @staticmethod
    def _resolve_frontend_base_url(frontend_base_url: str | None) -> str:
        configured_base_path = f"/{settings.frontend_base_path.strip('/')}" if settings.frontend_base_path.strip("/") else ""

        def normalize(raw: str | None) -> str | None:
            value = (raw or "").strip()
            if not value:
                return None
            parsed = urlparse(value)
            if parsed.scheme and parsed.netloc:
                base = f"{parsed.scheme}://{parsed.netloc}"
                first_segment = configured_base_path
                path_parts = [part for part in parsed.path.split("/") if part]
                if path_parts:
                    detected = f"/{path_parts[0]}"
                    if configured_base_path and detected == configured_base_path:
                        first_segment = configured_base_path
                return f"{base}{first_segment}".rstrip("/")
            return None

        fallback = settings.app_base_url.rstrip("/")
        if configured_base_path and not fallback.endswith(configured_base_path):
            fallback = f"{fallback}{configured_base_path}"
        return normalize(frontend_base_url) or fallback
