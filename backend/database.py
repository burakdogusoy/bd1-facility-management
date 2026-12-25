import os
from contextlib import contextmanager
from uuid import uuid4
import psycopg
from psycopg.rows import dict_row

@contextmanager
def connection():
    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as conn:
        yield conn

def create_employee(facility_id: str, display_name: str):
    with connection() as conn:
        return conn.execute(
            "INSERT INTO employees (id, facility_id, display_name) VALUES (%s,%s,%s) RETURNING *",
            (uuid4(), facility_id, display_name)
        ).fetchone()

def list_employees(facility_id: str):
    with connection() as conn:
        return conn.execute(
            "SELECT * FROM employees WHERE facility_id=%s ORDER BY display_name",
            (facility_id,)
        ).fetchall()
