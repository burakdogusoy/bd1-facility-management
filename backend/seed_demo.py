import os
from uuid import uuid4

from backend.database import connection


DEMO_FACILITIES = [
    {
        "name": "BD1 Demo - Residential Complex",
        "employees": [
            "Demo Security Officer",
            "Demo Cleaning Specialist",
            "Demo Mechanical Technician",
            "Demo Electrical Technician",
        ],
        "locations": [
            ("Main Entrance", "security"),
            ("Mechanical Room", "technical"),
            ("Underground Parking", "parking"),
            ("Swimming Pool", "social"),
        ],
    },
    {
        "name": "BD1 Demo - Business Center",
        "employees": [
            "Demo Security Specialist",
            "Demo Cleaning Supervisor",
            "Demo Maintenance Technician",
        ],
        "locations": [
            ("Reception", "security"),
            ("Electrical Room", "technical"),
            ("Office Floor", "office"),
            ("Service Corridor", "cleaning"),
        ],
    },
    {
        "name": "BD1 Demo - Mixed Use Development",
        "employees": [
            "Demo Technical Specialist",
            "Demo Cleaning Officer",
            "Demo Security Supervisor",
        ],
        "locations": [
            ("Shopping Area", "other"),
            ("Parking Entrance", "parking"),
            ("Pump Room", "technical"),
            ("Social Area", "social"),
        ],
    },
]


DEMO_TASKS = [
    ("Inspect fire safety equipment", "open"),
    ("Check mechanical equipment", "in_progress"),
    ("Complete daily cleaning inspection", "done"),
    ("Inspect emergency exits", "done"),
    ("Check parking access system", "open"),
    ("Review preventive maintenance checklist", "done"),
    ("Inspect electrical distribution panel", "in_progress"),
    ("Check water supply pressure", "done"),
]


DEMO_FAULTS = [
    ("Water pump vibration", "high", "open"),
    ("Lighting failure", "medium", "in_progress"),
    ("Parking barrier malfunction", "critical", "open"),
    ("Door handle replacement", "low", "resolved"),
    ("Ventilation noise", "medium", "resolved"),
]


def seed_demo():
    if os.getenv("BD1_ALLOW_DEMO_SEED") != "1":
        raise SystemExit(
            "Demo seeding is disabled. "
            "Set BD1_ALLOW_DEMO_SEED=1 only in a demo environment."
        )

    totals = {
        "facilities": 0,
        "employees": 0,
        "tasks": 0,
        "faults": 0,
        "locations": 0,
    }

    with connection() as conn:
        conn.execute(
            "SELECT pg_advisory_xact_lock(26012026)"
        )

        for demo in DEMO_FACILITIES:
            existing = conn.execute(
                "SELECT id FROM facilities WHERE name = %s",
                (demo["name"],),
            ).fetchone()

            if existing:
                print(f"Skipping existing demo: {demo['name']}")
                continue

            facility_id = uuid4()

            conn.execute(
                """
                INSERT INTO facilities (id, name)
                VALUES (%s, %s)
                """,
                (facility_id, demo["name"]),
            )

            totals["facilities"] += 1
            employee_ids = []

            for name in demo["employees"]:
                employee_id = uuid4()
                employee_ids.append(employee_id)

                conn.execute(
                    """
                    INSERT INTO employees
                        (id, facility_id, display_name, active)
                    VALUES (%s, %s, %s, TRUE)
                    """,
                    (employee_id, facility_id, name),
                )

                totals["employees"] += 1

            for index, (title, status) in enumerate(DEMO_TASKS):
                employee_id = employee_ids[
                    index % len(employee_ids)
                ]

                conn.execute(
                    """
                    INSERT INTO tasks
                        (id, facility_id, employee_id, title, status)
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    (
                        uuid4(),
                        facility_id,
                        employee_id,
                        title,
                        status,
                    ),
                )

                totals["tasks"] += 1

            for title, priority, status in DEMO_FAULTS:
                conn.execute(
                    """
                    INSERT INTO faults
                        (id, facility_id, title, description,
                         priority, status)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (
                        uuid4(),
                        facility_id,
                        title,
                        "Synthetic demonstration record.",
                        priority,
                        status,
                    ),
                )

                totals["faults"] += 1

            for name, category in demo["locations"]:
                conn.execute(
                    """
                    INSERT INTO locations
                        (id, facility_id, name, description,
                         building, floor, category, qr_token,
                         is_active)
                    VALUES
                        (%s, %s, %s, %s, %s, %s, %s, %s, TRUE)
                    """,
                    (
                        uuid4(),
                        facility_id,
                        name,
                        "Demonstration checkpoint.",
                        "Demo Building",
                        "Ground Floor",
                        category,
                        uuid4(),
                    ),
                )

                totals["locations"] += 1

    print("\nBD1 demonstration data created successfully.")
    print("-" * 45)

    for key, value in totals.items():
        print(f"{key.capitalize():15}: {value}")

    print("-" * 45)
    print("All records are synthetic demonstration data.")


if __name__ == "__main__":
    seed_demo()
