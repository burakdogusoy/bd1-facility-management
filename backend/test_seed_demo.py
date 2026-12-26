import os

import pytest

from backend.database import connection
from backend.seed_demo import (
    DEMO_FACILITIES,
    DEMO_TASKS,
    DEMO_FAULTS,
    seed_demo,
)


pytestmark = pytest.mark.skipif(
    os.getenv("BD1_RUN_INTEGRATION_TESTS") != "1",
    reason="Demo tests require a disposable test database.",
)


def get_demo_counts():
    names = [item["name"] for item in DEMO_FACILITIES]

    with connection() as conn:
        facilities = conn.execute(
            """
            SELECT id
            FROM facilities
            WHERE name = ANY(%s)
            """,
            (names,),
        ).fetchall()

        facility_ids = [
            item["id"] for item in facilities
        ]

        counts = {
            "facilities": len(facility_ids),
        }

        for table in (
            "employees",
            "tasks",
            "faults",
            "locations",
        ):
            result = conn.execute(
                f"""
                SELECT COUNT(*) AS total
                FROM {table}
                WHERE facility_id = ANY(%s::uuid[])
                """,
                (facility_ids,),
            ).fetchone()

            counts[table] = result["total"]

    return counts


def test_demo_seed_requires_explicit_permission(monkeypatch):
    monkeypatch.delenv(
        "BD1_ALLOW_DEMO_SEED",
        raising=False,
    )

    with pytest.raises(SystemExit):
        seed_demo()


def test_demo_seed_creates_expected_records(monkeypatch):
    monkeypatch.setenv(
        "BD1_ALLOW_DEMO_SEED",
        "1",
    )

    seed_demo()

    counts = get_demo_counts()

    expected = {
        "facilities": len(DEMO_FACILITIES),
        "employees": sum(
            len(item["employees"])
            for item in DEMO_FACILITIES
        ),
        "tasks": len(DEMO_FACILITIES) * len(DEMO_TASKS),
        "faults": len(DEMO_FACILITIES) * len(DEMO_FAULTS),
        "locations": sum(
            len(item["locations"])
            for item in DEMO_FACILITIES
        ),
    }

    assert counts == expected


def test_demo_seed_does_not_duplicate_records(monkeypatch):
    monkeypatch.setenv(
        "BD1_ALLOW_DEMO_SEED",
        "1",
    )

    seed_demo()
    first_counts = get_demo_counts()

    seed_demo()
    second_counts = get_demo_counts()

    assert first_counts == second_counts


def test_demo_task_distribution(monkeypatch):
    monkeypatch.setenv(
        "BD1_ALLOW_DEMO_SEED",
        "1",
    )

    seed_demo()

    names = [item["name"] for item in DEMO_FACILITIES]

    with connection() as conn:
        rows = conn.execute(
            """
            SELECT t.status, COUNT(*) AS total
            FROM tasks t
            JOIN facilities f
                ON f.id = t.facility_id
            WHERE f.name = ANY(%s)
            GROUP BY t.status
            """,
            (names,),
        ).fetchall()

    distribution = {
        row["status"]: row["total"]
        for row in rows
    }

    expected = {}

    for _, status in DEMO_TASKS:
        expected[status] = (
            expected.get(status, 0)
            + len(DEMO_FACILITIES)
        )

    assert distribution == expected


def test_demo_qr_tokens_are_unique(monkeypatch):
    monkeypatch.setenv(
        "BD1_ALLOW_DEMO_SEED",
        "1",
    )

    seed_demo()

    names = [item["name"] for item in DEMO_FACILITIES]

    with connection() as conn:
        rows = conn.execute(
            """
            SELECT l.qr_token
            FROM locations l
            JOIN facilities f
                ON f.id = l.facility_id
            WHERE f.name = ANY(%s)
            """,
            (names,),
        ).fetchall()

    tokens = [
        row["qr_token"]
        for row in rows
    ]

    expected_count = sum(
        len(item["locations"])
        for item in DEMO_FACILITIES
    )

    assert len(tokens) == expected_count
    assert len(set(tokens)) == expected_count
    assert all(tokens)
