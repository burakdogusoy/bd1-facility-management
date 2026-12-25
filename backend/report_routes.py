from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException

from backend.database import connection
from backend.auth_routes import require_roles

router = APIRouter(
    prefix="/reports",
    tags=["Reports and Analytics"],
)


def resolve_facility(user, facility_id):
    if user["role"] == "admin":
        return facility_id

    if facility_id and facility_id != user["facility_id"]:
        raise HTTPException(403, "Access denied")

    return user["facility_id"]


@router.get("/dashboard")
def dashboard(
    facility_id: UUID | None = None,
    user=Depends(require_roles(
        "admin", "manager", "supervisor"
    )),
):
    scope = resolve_facility(user, facility_id)

    with connection() as conn:
        result = conn.execute(
            """
            SELECT
                (
                    SELECT COUNT(*) FROM facilities
                    WHERE (%s::uuid IS NULL OR id = %s)
                ) AS total_facilities,
                (
                    SELECT COUNT(*) FROM employees
                    WHERE active = TRUE
                    AND (%s::uuid IS NULL OR facility_id = %s)
                ) AS active_employees,
                (
                    SELECT COUNT(*) FROM tasks
                    WHERE (%s::uuid IS NULL OR facility_id = %s)
                ) AS total_tasks,
                (
                    SELECT COUNT(*) FROM tasks
                    WHERE status = 'open'
                    AND (%s::uuid IS NULL OR facility_id = %s)
                ) AS open_tasks,
                (
                    SELECT COUNT(*) FROM tasks
                    WHERE status = 'in_progress'
                    AND (%s::uuid IS NULL OR facility_id = %s)
                ) AS in_progress_tasks,
                (
                    SELECT COUNT(*) FROM tasks
                    WHERE status = 'done'
                    AND (%s::uuid IS NULL OR facility_id = %s)
                ) AS completed_tasks,
                (
                    SELECT COUNT(*) FROM faults
                    WHERE status != 'resolved'
                    AND (%s::uuid IS NULL OR facility_id = %s)
                ) AS open_faults,
                (
                    SELECT COUNT(*) FROM faults
                    WHERE priority = 'critical'
                    AND status != 'resolved'
                    AND (%s::uuid IS NULL OR facility_id = %s)
                ) AS critical_faults,
                (
                    SELECT COUNT(*) FROM locations
                    WHERE is_active = TRUE
                    AND (%s::uuid IS NULL OR facility_id = %s)
                ) AS active_locations,
                (
                    SELECT COUNT(*) FROM location_visits
                    WHERE visited_at >= NOW() - INTERVAL '24 hours'
                    AND (%s::uuid IS NULL OR facility_id = %s)
                ) AS visits_last_24_hours
            """,
            (scope, scope) * 10,
        ).fetchone()

    total = result["total_tasks"]
    completed = result["completed_tasks"]

    result["task_completion_rate"] = (
        round(completed / total * 100, 2)
        if total else None
    )

    return result


@router.get("/employee-performance")
def employee_performance(
    facility_id: UUID | None = None,
    user=Depends(require_roles(
        "admin", "manager", "supervisor"
    )),
):
    scope = resolve_facility(user, facility_id)

    with connection() as conn:
        employees = conn.execute(
            """
            SELECT
                e.id,
                e.display_name,
                e.facility_id,
                COUNT(t.id) AS total_tasks,
                COUNT(t.id) FILTER (
                    WHERE t.status = 'done'
                ) AS completed_tasks,
                COUNT(t.id) FILTER (
                    WHERE t.status = 'open'
                ) AS open_tasks,
                COUNT(t.id) FILTER (
                    WHERE t.status = 'in_progress'
                ) AS in_progress_tasks
            FROM employees e
            LEFT JOIN tasks t
                ON t.employee_id = e.id
                AND t.facility_id = e.facility_id
            WHERE e.active = TRUE
            AND (%s::uuid IS NULL OR e.facility_id = %s)
            GROUP BY e.id, e.display_name, e.facility_id
            ORDER BY e.display_name
            """,
            (scope, scope),
        ).fetchall()

    for employee in employees:
        total = employee["total_tasks"]
        completed = employee["completed_tasks"]

        employee["completion_rate"] = (
            round(completed / total * 100, 2)
            if total else None
        )

    return employees


@router.get("/fault-analysis")
def fault_analysis(
    facility_id: UUID | None = None,
    user=Depends(require_roles(
        "admin", "manager", "supervisor"
    )),
):
    scope = resolve_facility(user, facility_id)

    with connection() as conn:
        return conn.execute(
            """
            SELECT
                priority,
                status,
                COUNT(*) AS total
            FROM faults
            WHERE (%s::uuid IS NULL OR facility_id = %s)
            GROUP BY priority, status
            ORDER BY priority, status
            """,
            (scope, scope),
        ).fetchall()


@router.get("/location-activity")
def location_activity(
    facility_id: UUID | None = None,
    user=Depends(require_roles(
        "admin", "manager", "supervisor"
    )),
):
    scope = resolve_facility(user, facility_id)

    with connection() as conn:
        return conn.execute(
            """
            SELECT
                l.id,
                l.name,
                l.category,
                l.facility_id,
                COUNT(v.id) AS total_visits,
                COUNT(v.id) FILTER (
                    WHERE v.visited_at >=
                        NOW() - INTERVAL '24 hours'
                ) AS visits_last_24_hours,
                MAX(v.visited_at) AS last_visit
            FROM locations l
            LEFT JOIN location_visits v
                ON v.location_id = l.id
                AND v.facility_id = l.facility_id
            WHERE l.is_active = TRUE
            AND (%s::uuid IS NULL OR l.facility_id = %s)
            GROUP BY l.id, l.name, l.category, l.facility_id
            ORDER BY l.name
            """,
            (scope, scope),
        ).fetchall()
