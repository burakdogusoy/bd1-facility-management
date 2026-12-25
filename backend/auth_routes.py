from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from uuid import UUID
import jwt

from backend.database import connection
from backend.auth import (
    verify_password,
    create_access_token,
    decode_access_token,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])
security = HTTPBearer()


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=1024)


@router.post("/login")
def login(data: LoginRequest):
    with connection() as conn:
        user = conn.execute(
            """
            SELECT id, email, full_name, password_hash,
                   role, facility_id, is_active
            FROM users
            WHERE LOWER(email) = LOWER(%s)
            """,
            (data.email.strip(),),
        ).fetchone()

        if (
            not user
            or not user["is_active"]
            or not verify_password(
                data.password, user["password_hash"]
            )
        ):
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password",
            )

        token = create_access_token(
            str(user["id"]), user["role"]
        )

        conn.execute(
            "UPDATE users SET last_login = NOW() WHERE id = %s",
            (user["id"],),
        )

        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "id": str(user["id"]),
                "email": user["email"],
                "full_name": user["full_name"],
                "role": user["role"],
                "facility_id": user["facility_id"],
            },
        }


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
):
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = UUID(payload["sub"])
    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token",
        )

    with connection() as conn:
        user = conn.execute(
            """
            SELECT id, email, full_name, role,
                   facility_id, is_active
            FROM users
            WHERE id = %s
            """,
            (user_id,),
        ).fetchone()

    if not user or not user["is_active"]:
        raise HTTPException(
            status_code=401,
            detail="User unavailable",
        )

    return user


def require_roles(*roles):
    def check_role(user=Depends(get_current_user)):
        if user["role"] not in roles:
            raise HTTPException(
                status_code=403,
                detail="Insufficient permissions",
            )
        return user

    return check_role


@router.get("/me")
def current_user(user=Depends(get_current_user)):
    return user
