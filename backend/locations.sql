CREATE TABLE IF NOT EXISTS locations (
    id UUID PRIMARY KEY,
    facility_id UUID NOT NULL REFERENCES facilities(id),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    building VARCHAR(100),
    floor VARCHAR(50),
    category VARCHAR(50) NOT NULL DEFAULT 'other',
    qr_token UUID NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (id, facility_id),

    CHECK (category IN (
        'security',
        'cleaning',
        'technical',
        'parking',
        'social',
        'office',
        'other'
    ))
);

CREATE TABLE IF NOT EXISTS location_visits (
    id UUID PRIMARY KEY,
    facility_id UUID NOT NULL REFERENCES facilities(id),
    location_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id),
    visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    notes TEXT,

    FOREIGN KEY (location_id, facility_id)
    REFERENCES locations (id, facility_id)
);

CREATE INDEX IF NOT EXISTS locations_facility_idx
ON locations (facility_id);

CREATE INDEX IF NOT EXISTS location_visits_location_idx
ON location_visits (location_id, visited_at);

CREATE INDEX IF NOT EXISTS location_visits_user_idx
ON location_visits (user_id, visited_at);

CREATE INDEX IF NOT EXISTS location_visits_facility_idx
ON location_visits (facility_id, visited_at);
