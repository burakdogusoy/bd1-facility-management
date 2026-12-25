CREATE TABLE facilities (
 id uuid PRIMARY KEY,
 name varchar(200) NOT NULL CHECK (length(trim(name)) > 0)
);
CREATE TABLE employees (
 id uuid PRIMARY KEY,
 facility_id uuid NOT NULL REFERENCES facilities(id),
 display_name varchar(200) NOT NULL,
 active boolean NOT NULL DEFAULT true,
 UNIQUE (id, facility_id)
);
CREATE TABLE tasks (
 id uuid PRIMARY KEY,
 facility_id uuid NOT NULL REFERENCES facilities(id),
 employee_id uuid,
 title varchar(200) NOT NULL,
 status varchar(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','done')),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (employee_id, facility_id) REFERENCES employees(id, facility_id)
);
CREATE INDEX tasks_facility_status_idx ON tasks(facility_id,status);
CREATE TABLE faults (
 id uuid PRIMARY KEY,
 facility_id uuid NOT NULL REFERENCES facilities(id),
 title varchar(200) NOT NULL,
 description text NOT NULL DEFAULT '',
 priority varchar(10) NOT NULL CHECK (priority IN ('low','medium','high','critical')),
 status varchar(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved')),
 created_at timestamptz NOT NULL DEFAULT now()
);
