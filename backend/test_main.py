from uuid import uuid4

import jwt
import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.auth import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
)

client = TestClient(app)


@pytest.fixture(autouse=True)
def configure_test_environment(monkeypatch):
    monkeypatch.setenv(
        "BD1_SECRET_KEY",
        "bd1-test-secret-key-not-for-production-123456",
    )


def test_health():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_password_hashing():
    password = "BD1-Test-Password-2026"
    hashed = hash_password(password)

    assert hashed != password
    assert verify_password(password, hashed)
    assert not verify_password("wrong-password", hashed)


def test_access_token():
    user_id = str(uuid4())

    token = create_access_token(user_id, "admin")
    payload = decode_access_token(token)

    assert payload["sub"] == user_id
    assert payload["role"] == "admin"


def test_invalid_token():
    with pytest.raises((jwt.InvalidTokenError, ValueError)):
        decode_access_token("invalid-token")


@pytest.mark.parametrize(
    "endpoint",
    [
        "/facilities",
        "/employees",
        "/tasks",
        "/faults",
        "/users",
        "/locations",
        "/reports/dashboard",
        "/reports/employee-performance",
        "/reports/fault-analysis",
        "/reports/location-activity",
        "/auth/me",
    ],
)
def test_protected_endpoints(endpoint):
    response = client.get(endpoint)

    assert response.status_code in (401, 403)


def test_invalid_authorization():
    response = client.get(
        "/facilities",
        headers={
            "Authorization": "Bearer invalid-token"
        },
    )

    assert response.status_code == 401


def test_openapi_schema():
    response = client.get("/openapi.json")

    assert response.status_code == 200

    paths = response.json()["paths"]

    expected_paths = [
        "/health",
        "/auth/login",
        "/auth/me",
        "/facilities",
        "/employees",
        "/tasks",
        "/faults",
        "/users",
        "/locations",
        "/locations/scan",
        "/reports/dashboard",
    ]

    for path in expected_paths:
        assert path in paths
