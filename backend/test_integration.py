import os
import secrets
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.auth import hash_password
from backend.database import connection


pytestmark = pytest.mark.skipif(
    os.getenv("BD1_RUN_INTEGRATION_TESTS") != "1",
    reason="Integration tests require a disposable test database.",
)

client = TestClient(app)


def request(method, path, token=None, **kwargs):
    headers = {}

    if token:
        headers["Authorization"] = f"Bearer {token}"

    response = client.request(
        method,
        path,
        headers=headers,
        **kwargs,
    )

    assert response.status_code in (200, 201), (
        f"{method} {path}: "
        f"{response.status_code} {response.text}"
    )

    return response.json()


def login(email, password):
    result = request(
        "POST",
        "/auth/login",
        json={
            "email": email,
            "password": password,
        },
    )

    assert result["access_token"]
    return result["access_token"]


@pytest.fixture(scope="module")
def admin_token():
    admin_id = uuid4()
    email = f"admin-{uuid4().hex}@example.test"
    password = secrets.token_hex(24)

    with connection() as conn:
        conn.execute(
            """
            INSERT INTO users
                (id, email, full_name, password_hash, role)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (
                admin_id,
                email,
                "BD1 Integration Administrator",
                hash_password(password),
                "admin",
            ),
        )

    return login(email, password)


def test_complete_facility_workflow(admin_token):
    suffix = uuid4().hex[:8]

    # 1. Verify administrator identity
    profile = request(
        "GET",
        "/auth/me",
        admin_token,
    )

    assert profile["role"] == "admin"

    # 2. Create facility
    facility = request(
        "POST",
        "/facilities",
        admin_token,
        json={
            "name": f"BD1 Test Facility {suffix}",
        },
    )

    facility_id = facility["id"]

    # 3. Create employee
    employee = request(
        "POST",
        "/employees",
        admin_token,
        json={
            "facility_id": facility_id,
            "display_name": "Test Technician",
        },
    )

    employee_id = employee["id"]

    # 4. Create employee account
    email = f"employee-{suffix}@example.test"
    password = secrets.token_hex(24)

    account = request(
        "POST",
        "/users",
        admin_token,
        json={
            "email": email,
            "full_name": "Test Technician",
            "password": password,
            "role": "employee",
            "facility_id": facility_id,
            "employee_id": employee_id,
        },
    )

    assert account["role"] == "employee"

    employee_token = login(email, password)

    # 5. Assign a maintenance task
    task = request(
        "POST",
        "/tasks",
        admin_token,
        json={
            "facility_id": facility_id,
            "employee_id": employee_id,
            "title": "Inspect mechanical equipment",
        },
    )

    task_id = task["id"]

    # 6. Verify employee can see assigned task
    tasks = request(
        "GET",
        "/tasks",
        employee_token,
    )

    assert any(item["id"] == task_id for item in tasks)

    # 7. Start and complete the task
    request(
        "PATCH",
        f"/tasks/{task_id}/status?status=in_progress",
        employee_token,
    )

    completed = request(
        "PATCH",
        f"/tasks/{task_id}/status?status=done",
        employee_token,
    )

    assert completed["status"] == "done"

    # 8. Report a fault
    fault = request(
        "POST",
        "/faults",
        employee_token,
        json={
            "facility_id": facility_id,
            "title": "Water pump fault",
            "description": "Integration test fault",
            "priority": "high",
        },
    )

    assert fault["status"] == "open"

    # 9. Resolve fault as administrator
    resolved = request(
        "PATCH",
        f"/faults/{fault['id']}/status",
        admin_token,
        json={
            "status": "resolved",
        },
    )

    assert resolved["status"] == "resolved"

    # 10. Create QR checkpoint
    location = request(
        "POST",
        "/locations",
        admin_token,
        json={
            "facility_id": facility_id,
            "name": "Mechanical Room",
            "building": "Block A",
            "floor": "B1",
            "category": "technical",
        },
    )

    # 11. Register employee checkpoint visit
    request(
        "POST",
        "/locations/scan",
        employee_token,
        json={
            "qr_token": location["qr_token"],
            "notes": "Equipment inspected.",
        },
    )

    # 12. Verify checkpoint history
    visits = request(
        "GET",
        f"/locations/{location['id']}/visits",
        admin_token,
    )

    assert len(visits) >= 1

    # 13. Verify dashboard statistics
    dashboard = request(
        "GET",
        f"/reports/dashboard?facility_id={facility_id}",
        admin_token,
    )

    assert dashboard["total_facilities"] == 1
    assert dashboard["active_employees"] == 1
    assert dashboard["total_tasks"] == 1
    assert dashboard["completed_tasks"] == 1
    assert dashboard["open_faults"] == 0
    assert dashboard["active_locations"] == 1
    assert dashboard["visits_last_24_hours"] >= 1

    # 14. Verify report endpoints
    for endpoint in (
        "employee-performance",
        "fault-analysis",
        "location-activity",
    ):
        report = request(
            "GET",
            f"/reports/{endpoint}?facility_id={facility_id}",
            admin_token,
        )

        assert len(report) >= 1

    # 15. Verify employee permission restrictions
    headers = {
        "Authorization": f"Bearer {employee_token}",
    }

    for endpoint in (
        "/users",
        "/employees",
        "/reports/dashboard",
    ):
        response = client.get(
            endpoint,
            headers=headers,
        )

        assert response.status_code == 403

    # 16. Verify cross-facility access restrictions
    other_facility = request(
        "POST",
        "/facilities",
        admin_token,
        json={
            "name": f"Restricted Facility {suffix}",
        },
    )

    response = client.post(
        "/faults",
        headers=headers,
        json={
            "facility_id": other_facility["id"],
            "title": "Unauthorized fault",
            "priority": "low",
        },
    )

    assert response.status_code == 403

    # 17. Disable employee account
    request(
        "PATCH",
        f"/users/{account['id']}/status",
        admin_token,
        json={
            "is_active": False,
        },
    )

    # 18. Verify disabled account loses access
    response = client.get(
        "/auth/me",
        headers=headers,
    )

    assert response.status_code in (401, 403)

    # 19. Verify disabled account cannot log in
    response = client.post(
        "/auth/login",
        json={
            "email": email,
            "password": password,
        },
    )

    assert response.status_code in (401, 403)
