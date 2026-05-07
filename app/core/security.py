from datetime import datetime, timedelta, timezone
from hashlib import sha256
from hashlib import pbkdf2_hmac
from hmac import compare_digest
from os import urandom

from jwt import encode

from app.core.config import get_settings

settings = get_settings()


def hash_password(password: str) -> str:
    salt = urandom(16)
    key = pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 200_000)
    return f"{salt.hex()}${key.hex()}"


def verify_password(password: str, hashed_password: str) -> bool:
    try:
        salt_hex, key_hex = hashed_password.split("$", maxsplit=1)
    except ValueError:
        return False

    salt = bytes.fromhex(salt_hex)
    expected_key = bytes.fromhex(key_hex)
    check_key = pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 200_000)
    return compare_digest(check_key, expected_key)


def create_access_token(user_id: int, expires_minutes: int = 60) -> str:
    expire_at = datetime.now(timezone.utc) + timedelta(minutes=expires_minutes)
    payload = {"sub": str(user_id), "exp": expire_at}
    return encode(payload, settings.secret_key, algorithm=settings.algorithm)


def hash_reset_token(raw_token: str) -> str:
    salted = f"{raw_token}:{settings.reset_token_secret}"
    return sha256(salted.encode("utf-8")).hexdigest()


def hash_invite_token(raw_token: str) -> str:
    salted = f"invite:{raw_token}:{settings.reset_token_secret}"
    return sha256(salted.encode("utf-8")).hexdigest()
