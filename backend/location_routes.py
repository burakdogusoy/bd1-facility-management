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
    prefix="/locations",
    tags=["Location and QR Management"],
)

Category = Literal[
    "security",
    "cleaning",
    "technical",
    "parking",
    "social",
    "office",
    "other",
]


class LocationCreate(BaseModel):
    facility_id: UUID
    name: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=5000)
    building: str = Field(default="", max_length=100)
    floor: str = Field(default="", max_length=50)
    category: Category = "other"


class QRScan(BaseModel):
    qr_token: UUID
    notes: str = Field(default="", max_length=2000)


def check_facility(user, facility_id):
    if (
        user["role"] != "admin"
        and user["facility_id"] != facility_id
    ):
        raise HTTPException(403, "Access denied")


@router.post("", status_code=201)
def create_location(
    data: LocationCreate,
    user=Depends(require_roles("admin", "manager")),
):
    check_facility(user, data.facility_id)

    if not data.name.strip():
        raise HTTPException(400, "Invalid location name")

    with connection() as conn:
        facility = conn.execute(
            "SELECT id FROM facilities WHERE id = %s",
            (data.facility_id,),
        ).fetchone()

        if not facility:
            raise HTTPException(404, "Facility not found")

        return conn.execute(
            """
            INSERT INTO locations (
                id, facility_id, name,
                description, building, floor,
                category, qr_token
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING *
            """,
            (
                uuid4(),
                data.facility_id,
                data.name.strip(),
                data.description,
                data.building,
                data.floor,
                data.category,
                uuid4(),
            ),
        ).fetchone()


@router.get("")
def list_locations(
    user=Depends(require_roles(
        "admin", "manager", "supervisor"
    )),
):
    with connection() as conn:
        if user["role"] == "admin":
            return conn.execute(
                """
                SELECT * FROM locations
                ORDER BY name
                """
            ).fetchall()

        return conn.execute(
            """
            SELECT * FROM locations
            WHERE facility_id = %s
            ORDER BY name
            """,
            (user["facility_id"],),
        ).fetchall()


@router.post("/scan", status_code=201)
def scan_location(
    data: QRScan,
    user=Depends(get_current_user),
):
    with connection() as conn:
        location = conn.execute(
            """
            SELECT id, facility_id, name
            FROM locations
            WHERE qr_token = %s
            AND is_active = TRUE
            """,
            (data.qr_token,),
        ).fetchone()

        if not location:
            raise HTTPException(404, "Invalid QR code")

        check_facility(user, location["facility_id"])

        if user["role"] == "employee":
            employee = conn.execute(
                """
                SELECT e.id
                FROM users u
                JOIN employees e
                  ON e.id = u.employee_id
                 AND e.facility_id = u.facility_id
                WHERE u.id = %s
                AND u.is_active = TRUE
                AND e.active = TRUE
                """,
                (user["id"],),
            ).fetchone()

            if not employee:
                raise HTTPException(
                    403, "Active employee account required"
                )

        visit = conn.execute(
            """
            INSERT INTO location_visits (
                id, facility_id, location_id,
                user_id, notes
            )
            VALUES (%s, %s, %s, %s, %s)
            RETURNING *
            """,
            (
                uuid4(),
                location["facility_id"],
                location["id"],
                user["id"],
                data.notes,
            ),
        ).fetchone()

        return {
            "message": "Location visit recorded",
            "location": location["name"],
            "visit": visit,
        }


@router.get("/{location_id}/visits")
def list_location_visits(
    location_id: UUID,
    user=Depends(require_roles(
        "admin", "manager", "supervisor"
    )),
):
    with connection() as conn:
        location = conn.execute(
            """
            SELECT id, facility_id
            FROM locations
            WHERE id = %s
            """,
            (location_id,),
        ).fetchone()

        if not location:
            raise HTTPException(404, "Location not found")

        check_facility(user, location["facility_id"])

        return conn.execute(
            """
            SELECT v.id,
                   v.location_id,
                   v.visited_at,
                   v.notes,
                   u.full_name,
                   u.role
            FROM location_visits v
            JOIN users u ON u.id = v.user_id
            WHERE v.location_id = %s
            ORDER BY v.visited_at DESC
            LIMIT 500
            """,
            (location_id,),
        ).fetchall()
