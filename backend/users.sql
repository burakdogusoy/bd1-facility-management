CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    email VARCHAR(254) NOT NULL,
    full_name VARCHAR(200) NOT NULL,
    password_hash TEXT NOT NULL,

    role VARCHAR(20) NOT NULL
        CHECK (
            role IN (
                'admin',
                'manager',
                'supervisor',
                'employee'
            )
        ),

    facility_id UUID REFERENCES facilities(id),

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login TIMESTAMPTZ,

    CHECK (role = 'admin' OR facility_id IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx
    ON users (LOWER(email));

CREATE INDEX IF NOT EXISTS users_facility_idx
    ON users (facility_id);

CREATE INDEX IF NOT EXISTS users_role_idx
    ON users (role);
