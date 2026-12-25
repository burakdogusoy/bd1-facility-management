"""
BD1 Facility Management
Authentication and password security utilities.
"""

import os
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError

password_hasher = PasswordHasher()

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

VALID_ROLES = {
    "admin",
    "manager",
    "supervisor",
    "employee",
}


def get_secret_key() -> str:
    secret = os.environ.get("BD1_SECRET_KEY", "")
    if len(secret) < 32:
        raise RuntimeError(
            "BD1_SECRET_KEY must contain at least 32 characters."
        )
    return secret


def hash_password(password: str) -> str:
    if len(password) < 12:
        raise ValueError(
            "Password must contain at least 12 characters."
        )
    return password_hasher.hash(password)


def verify_password(password: str, hashed_password: str) -> bool:
    try:
        return password_hasher.verify(hashed_password, password)
    except (VerificationError, ValueError):
        return False


def create_access_token(user_id: str, role: str) -> str:
    if role not in VALID_ROLES:
        raise ValueError("Invalid user role.")

    now = datetime.now(timezone.utc)

    payload = {
        "sub": str(user_id),
        "role": role,
        "iat": now,
        "exp": now + timedelta(
            minutes=ACCESS_TOKEN_EXPIRE_MINUTES
        ),
        "iss": "bd1",
        "aud": "bd1-api",
    }

    return jwt.encode(
        payload,
        get_secret_key(),
        algorithm=ALGORITHM,
    )


def decode_access_token(token: str) -> dict:
    payload = jwt.decode(
        token,
        get_secret_key(),
        algorithms=[ALGORITHM],
        issuer="bd1",
        audience="bd1-api",
        options={
            "require": ["sub", "role", "iat", "exp"]
        },
    )

    if payload["role"] not in VALID_ROLES:
        raise jwt.InvalidTokenError("Invalid role.")

    return payload
