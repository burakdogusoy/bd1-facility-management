from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from backend.database import connection
from backend.auth_routes import (
    get_current_user,
    require_roles,
)

router = APIRouter(
    prefix="/faults",
    tags=["Fault Management"],
)

Priority = Literal["low", "medium", "high", "critical"]
Status = Literal["open", "in_progress", "resolved"]


class FaultCreate(BaseModel):
    facility_id: UUID
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=5000)
    priority: Priority = "medium"


class FaultUpdate(BaseModel):
    status: Status


def check_facility_access(user, facility_id):
    if user["role"] != "admin":
        if user["facility_id"] != facility_id:
            raise HTTPException(403, "Access denied")


@router.post("", status_code=201)
def create_fault(
    data: FaultCreate,
    user=Depends(get_current_user),
):
    check_facility_access(user, data.facility_id)

    with connection() as conn:
        facility = conn.execute(
            "SELECT id FROM facilities WHERE id = %s",
            (data.facility_id,),
        ).fetchone()

        if not facility:
            raise HTTPException(404, "Facility not found")

        return conn.execute(
            """
            INSERT INTO faults (
                id,
                facility_id,
                title,
                description,
                priority,
                status
            )
            VALUES (%s, %s, %s, %s, %s, 'open')
            RETURNING *
            """,
            (
                uuid4(),
                data.facility_id,
                data.title,
                data.description,
                data.priority,
            ),
        ).fetchone()


@router.get("")
def list_faults(
    user=Depends(require_roles(
        "admin", "manager", "supervisor"
    )),
):
    with connection() as conn:
        if user["role"] == "admin":
            return conn.execute(
                """
                SELECT * FROM faults
                ORDER BY created_at DESC
                """
            ).fetchall()

        return conn.execute(
            """
            SELECT * FROM faults
            WHERE facility_id = %s
            ORDER BY created_at DESC
            """,
            (user["facility_id"],),
        ).fetchall()


@router.patch("/{fault_id}/status")
def update_fault_status(
    fault_id: UUID,
    data: FaultUpdate,
    user=Depends(require_roles(
        "admin", "manager", "supervisor"
    )),
):
    with connection() as conn:
        fault = conn.execute(
            "SELECT * FROM faults WHERE id = %s",
            (fault_id,),
        ).fetchone()

        if not fault:
            raise HTTPException(404, "Fault not found")

        check_facility_access(
            user, fault["facility_id"]
        )

        return conn.execute(
            """
            UPDATE faults
            SET status = %s
            WHERE id = %s
            RETURNING *
            """,
            (data.status, fault_id),
        ).fetchone()
