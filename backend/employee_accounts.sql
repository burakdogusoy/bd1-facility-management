ALTER TABLE users
ADD COLUMN IF NOT EXISTS employee_id UUID;

ALTER TABLE users
ADD CONSTRAINT users_employee_facility_fk
FOREIGN KEY (employee_id, facility_id)
REFERENCES employees (id, facility_id);

ALTER TABLE users
ADD CONSTRAINT users_employee_role_check
CHECK (
    employee_id IS NULL
    OR (
        role = 'employee'
        AND facility_id IS NOT NULL
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS users_employee_idx
ON users (employee_id)
WHERE employee_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS tasks_employee_idx
ON tasks (employee_id);

CREATE INDEX IF NOT EXISTS tasks_facility_status_idx
ON tasks (facility_id, status);

CREATE INDEX IF NOT EXISTS faults_facility_status_idx
ON faults (facility_id, status);
