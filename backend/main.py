from fastapi import FastAPI, HTTPException, Depends
from pydantic import BaseModel, Field
from typing import Literal
from uuid import UUID, uuid4

from backend.database import connection
from backend.fault_routes import router as fault_router
from backend.auth_routes import (
    router as auth_router,
    get_current_user,
    require_roles,
)

app = FastAPI(
    title="BD1 Facility Management",
    description="Open-source facility management platform",
    version="0.1.0-dev",
)

app.include_router(auth_router)
app.include_router(fault_router)


class Facility(BaseModel):
    name: str = Field(min_length=1, max_length=200)


class Employee(BaseModel):
    facility_id: UUID
    display_name: str = Field(min_length=1, max_length=200)


class Task(BaseModel):
    facility_id: UUID
    employee_id: UUID | None = None
    title: str = Field(min_length=1, max_length=200)


def check_facility(user, facility_id):
    if user["role"] != "admin":
        if user["facility_id"] != facility_id:
            raise HTTPException(403, "Access denied")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/facilities", status_code=201)
def create_facility(
    data: Facility,
    user=Depends(require_roles("admin")),
):
    with connection() as conn:
        return conn.execute(
            """
            INSERT INTO facilities (id, name)
            VALUES (%s, %s)
            RETURNING *
            """,
            (uuid4(), data.name),
        ).fetchone()


@app.get("/facilities")
def list_facilities(user=Depends(get_current_user)):
    with connection() as conn:
        if user["role"] == "admin":
            return conn.execute(
                "SELECT * FROM facilities ORDER BY name"
            ).fetchall()

        return conn.execute(
            "SELECT * FROM facilities WHERE id = %s",
            (user["facility_id"],),
        ).fetchall()


@app.post("/employees", status_code=201)
def create_employee(
    data: Employee,
    user=Depends(require_roles("admin", "manager")),
):
    check_facility(user, data.facility_id)

    with connection() as conn:
        facility = conn.execute(
            "SELECT id FROM facilities WHERE id = %s",
            (data.facility_id,),
        ).fetchone()

        if not facility:
            raise HTTPException(404, "Facility not found")

        return conn.execute(
            """
            INSERT INTO employees
                (id, facility_id, display_name)
            VALUES (%s, %s, %s)
            RETURNING *
            """,
            (uuid4(), data.facility_id, data.display_name),
        ).fetchone()


@app.get("/employees")
def list_employees(
    user=Depends(require_roles(
        "admin", "manager", "supervisor"
    )),
):
    with connection() as conn:
        if user["role"] == "admin":
            return conn.execute(
                "SELECT * FROM employees ORDER BY display_name"
            ).fetchall()

        return conn.execute(
            """
            SELECT * FROM employees
            WHERE facility_id = %s
            ORDER BY display_name
            """,
            (user["facility_id"],),
        ).fetchall()


@app.post("/tasks", status_code=201)
def create_task(
    data: Task,
    user=Depends(require_roles(
        "admin", "manager", "supervisor"
    )),
):
    check_facility(user, data.facility_id)

    with connection() as conn:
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
                WHERE id = %s AND facility_id = %s
                AND active = TRUE
                """,
                (data.employee_id, data.facility_id),
            ).fetchone()

            if not employee:
                raise HTTPException(400, "Invalid employee")

        return conn.execute(
            """
            INSERT INTO tasks
                (id, facility_id, employee_id, title)
            VALUES (%s, %s, %s, %s)
            RETURNING *
            """,
            (
                uuid4(),
                data.facility_id,
                data.employee_id,
                data.title,
            ),
        ).fetchone()


@app.get("/tasks")
def list_tasks(
    user=Depends(require_roles(
        "admin", "manager", "supervisor"
    )),
):
    with connection() as conn:
        if user["role"] == "admin":
            return conn.execute(
                "SELECT * FROM tasks ORDER BY created_at DESC"
            ).fetchall()

        return conn.execute(
            """
            SELECT * FROM tasks
            WHERE facility_id = %s
            ORDER BY created_at DESC
            """,
            (user["facility_id"],),
        ).fetchall()


@app.patch("/tasks/{task_id}/status")
def update_task_status(
    task_id: UUID,
    status: Literal["open", "in_progress", "done"],
    user=Depends(require_roles(
        "admin", "manager", "supervisor"
    )),
):
    with connection() as conn:
        task = conn.execute(
            "SELECT * FROM tasks WHERE id = %s",
            (task_id,),
        ).fetchone()

        if not task:
            raise HTTPException(404, "Task not found")

        check_facility(user, task["facility_id"])

        return conn.execute(
            """
            UPDATE tasks SET status = %s
            WHERE id = %s
            RETURNING *
            """,
            (status, task_id),
        ).fetchone()
