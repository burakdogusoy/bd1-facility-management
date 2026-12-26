"""Read-only synthetic demo API. Enabled exclusively in the demo web image.

This router is NOT included in the regular backend.main application.
Only returns summaries from the three explicitly named synthetic facilities.
"""
import os

from fastapi import APIRouter, HTTPException
from backend.database import connection


router = APIRouter(prefix="/demo", tags=["Public demonstration"])

_DEMO_FACILITIES = (
    "BD1 Demo - Residential Complex",
    "BD1 Demo - Business Center",
    "BD1 Demo - Mixed Use Development",
)


@router.get("/overview")
def demo_overview():
    if os.environ.get("BD1_PUBLIC_DEMO") != "1":
        raise HTTPException(404, "Demo preview is not enabled")

    # Each query is tightly scoped to the exact synthetic facility names.
    # No accounts, contact data, QR tokens, visitor logs or secrets are returned.
    with connection() as conn:
        facilities = conn.execute(
            """
            SELECT f.id, f.name,
                   (SELECT count(*) FROM employees e
                    WHERE e.facility_id = f.id AND e.active) AS employees,
                   (SELECT count(*) FROM tasks t
                    WHERE t.facility_id = f.id) AS tasks,
                   (SELECT count(*) FROM tasks t
                    WHERE t.facility_id = f.id AND t.status = 'done') AS completed_tasks,
                   (SELECT count(*) FROM faults x
                    WHERE x.facility_id = f.id AND x.status != 'resolved') AS open_faults,
                   (SELECT count(*) FROM locations l
                    WHERE l.facility_id = f.id AND l.is_active) AS checkpoints
            FROM facilities f
            WHERE f.name = ANY(%s)
            ORDER BY f.name
            """,
            (list(_DEMO_FACILITIES),),
        ).fetchall()

        tasks = conn.execute(
            """
            SELECT f.name AS facility, t.title, t.status
            FROM tasks t JOIN facilities f ON f.id = t.facility_id
            WHERE f.name = ANY(%s)
              AND t.title = ANY(%s)
            ORDER BY f.name, t.title
            LIMIT 48
            """,
            (
                list(_DEMO_FACILITIES),
                [
                    "Inspect fire safety equipment",
                    "Check mechanical equipment",
                    "Complete daily cleaning inspection",
                    "Inspect emergency exits",
                    "Check parking access system",
                    "Review preventive maintenance checklist",
                    "Inspect electrical distribution panel",
                    "Check water supply pressure",
                ],
            ),
        ).fetchall()

        faults = conn.execute(
            """
            SELECT f.name AS facility, x.title, x.priority, x.status
            FROM faults x JOIN facilities f ON f.id = x.facility_id
            WHERE f.name = ANY(%s)
              AND x.title = ANY(%s)
            ORDER BY f.name, x.title
            LIMIT 30
            """,
            (
                list(_DEMO_FACILITIES),
                [
                    "Water pump vibration",
                    "Lighting failure",
                    "Parking barrier malfunction",
                    "Door handle replacement",
                    "Ventilation noise",
                ],
            ),
        ).fetchall()

    return {
        "mode": "read_only",
        "synthetic": True,
        "facilities": [
            {
                "name": row["name"],
                "employees": row["employees"],
                "tasks": row["tasks"],
                "completed_tasks": row["completed_tasks"],
                "open_faults": row["open_faults"],
                "checkpoints": row["checkpoints"],
            }
            for row in facilities
        ],
        "tasks": tasks,
        "faults": faults,
    }
