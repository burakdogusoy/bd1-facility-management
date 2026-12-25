from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from psycopg.errors import UniqueViolation

from backend.database import connection
from backend.auth import hash_password
from backend.auth_routes import require_roles

router = APIRouter(
    prefix="/users",
    tags=["User Management"],
)

Role = Literal[
    "admin", "manager", "supervisor", "employee"
]


class UserCreate(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    full_name: str = Field(min_length=1, max_length=200)
    password: str = Field(min_length=12, max_length=1024)
    role: Role
    facility_id: UUID | None = None
    employee_id: UUID | None = None


class UserStatus(BaseModel):
    is_active: bool


@router.post("", status_code=201)
def create_user(
    data: UserCreate,
    user=Depends(require_roles("admin", "manager")),
):
    email = data.email.strip().lower()

    if "@" not in email:
        raise HTTPException(400, "Invalid email")

    if not data.full_name.strip():
        raise HTTPException(400, "Invalid full name")

    if user["role"] == "manager":
        if data.role not in ("supervisor", "employee"):
            raise HTTPException(403, "Role not permitted")

        if data.facility_id != user["facility_id"]:
            raise HTTPException(403, "Access denied")

    if data.role != "admin" and not data.facility_id:
        raise HTTPException(400, "Facility is required")

    if data.role == "employee" and not data.employee_id:
        raise HTTPException(400, "Employee is required")

    if data.employee_id and data.role != "employee":
        raise HTTPException(400, "Invalid employee role")

    try:
        with connection() as conn:
            if data.facility_id:
                facility = conn.execute(
                    "SELECT id FROM facilities WHERE id = %s",
                    (data.facility_id,),
                ).fetchone()

                if not facility:
                    raise HTTPException(404, "Facility not found")

            if data.employee_id:
                employee = conn.execute(
                    """
                    SELECT id FROM employees
                    WHERE id = %s
                    AND facility_id = %s
                    AND active = TRUE
                    """,
                    (data.employee_id, data.facility_id),
                ).fetchone()

                if not employee:
                    raise HTTPException(400, "Invalid employee")

            return conn.execute(
                """
                INSERT INTO users (
                    id, email, full_name,
                    password_hash, role,
                    facility_id, employee_id
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING id, email, full_name, role,
                          facility_id, employee_id,
                          is_active, created_at
                """,
                (
                    uuid4(),
                    email,
                    data.full_name.strip(),
                    hash_password(data.password),
                    data.role,
                    data.facility_id,
                    data.employee_id,
                ),
            ).fetchone()

    except UniqueViolation:
        raise HTTPException(
            409,
            "Email or employee account already exists",
        )


@router.get("")
def list_users(
    user=Depends(require_roles("admin", "manager")),
):
    with connection() as conn:
        if user["role"] == "admin":
            return conn.execute(
                """
                SELECT id, email, full_name, role,
                       facility_id, employee_id,
                       is_active, created_at, last_login
                FROM users
                ORDER BY full_name
                """
            ).fetchall()

        return conn.execute(
            """
            SELECT id, email, full_name, role,
                   facility_id, employee_id,
                   is_active, created_at, last_login
            FROM users
            WHERE facility_id = %s
            AND role IN ('supervisor', 'employee')
            ORDER BY full_name
            """,
            (user["facility_id"],),
        ).fetchall()


@router.patch("/{user_id}/status")
def update_user_status(
    user_id: UUID,
    data: UserStatus,
    user=Depends(require_roles("admin", "manager")),
):
    if user_id == user["id"]:
        raise HTTPException(
            400, "Cannot change your own account status"
        )

    with connection() as conn:
        target = conn.execute(
            """
            SELECT id, role, facility_id
            FROM users
            WHERE id = %s
            FOR UPDATE
            """,
            (user_id,),
        ).fetchone()

        if not target:
            raise HTTPException(404, "User not found")

        if target["role"] == "admin":
            raise HTTPException(
                403, "Administrator status cannot be changed here"
            )

        if user["role"] == "manager":
            if (
                target["facility_id"] != user["facility_id"]
                or target["role"] not in (
                    "supervisor", "employee"
                )
            ):
                raise HTTPException(403, "Access denied")

        return conn.execute(
            """
            UPDATE users
            SET is_active = %s,
                updated_at = NOW()
            WHERE id = %s
            RETURNING id, email, full_name,
                      role, is_active
            """,
            (data.is_active, user_id),
        ).fetchone()
