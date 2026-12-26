"""Explicitly initialize an empty PostgreSQL database for BD1.

Never runs at web startup. Refuses existing BD1 or non-BD1 public tables.
Usage: BD1_ALLOW_SCHEMA_INIT=1 python -m backend.init_database
"""

import os
from pathlib import Path

from backend.database import connection


SQL_FILES = (
    "schema.sql",
    "users.sql",
    "employee_accounts.sql",
    "locations.sql",
)


def initialize_database():
    if os.getenv("BD1_ALLOW_SCHEMA_INIT") != "1":
        raise SystemExit(
            "Refusing to initialize. Set BD1_ALLOW_SCHEMA_INIT=1 "
            "only for an empty, isolated BD1 database."
        )

    scripts = [
        (Path(__file__).resolve().parent / name).read_text(encoding="utf-8")
        for name in SQL_FILES
    ]

    with connection() as conn:
        # Guard concurrent invocations. PostgreSQL transactions roll back
        # the entire initialization if any SQL script fails.
        conn.execute("SELECT pg_advisory_xact_lock(26012027)")

        existing = conn.execute(
            """
            SELECT tablename
            FROM pg_catalog.pg_tables
            WHERE schemaname = 'public'
            ORDER BY tablename
            """
        ).fetchall()

        if existing:
            names = ", ".join(row["tablename"] for row in existing)
            raise SystemExit(
                "Refusing to initialize a non-empty database. "
                f"Existing public tables: {names}"
            )

        for name, sql in zip(SQL_FILES, scripts):
            conn.execute(sql)
            print(f"Initialized: {name}")

        required = {
            "facilities",
            "employees",
            "tasks",
            "faults",
            "users",
            "locations",
            "location_visits",
        }
        actual = {
            row["tablename"]
            for row in conn.execute(
                """
                SELECT tablename
                FROM pg_catalog.pg_tables
                WHERE schemaname = 'public'
                """
            ).fetchall()
        }
        missing = required - actual
        if missing:
            raise RuntimeError(f"Schema incomplete: {sorted(missing)}")

    print("BD1 schema initialized successfully.")


if __name__ == "__main__":
    initialize_database()
