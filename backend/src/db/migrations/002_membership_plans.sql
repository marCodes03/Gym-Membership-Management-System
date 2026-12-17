-- Sprint 2: Dynamic Duration-Based Membership Plans Catalog
CREATE TABLE IF NOT EXISTS membership_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(80) NOT NULL,
    duration_days INTEGER NOT NULL CHECK (duration_days >= 1 AND duration_days <= 3650),
    price NUMERIC(10, 2) NOT NULL CHECK (price > 0 AND price <= 500000.00),
    description VARCHAR(250),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_membership_plans_name_lower
    ON membership_plans (LOWER(TRIM(name)));

CREATE INDEX IF NOT EXISTS idx_membership_plans_active_duration
    ON membership_plans (is_active, duration_days ASC);

-- Seed Default Duration-Based Access Plans (Day, Week, Month, 90-Days Access)
INSERT INTO membership_plans (name, duration_days, price, description, is_active)
VALUES
    ('Day Access',     1,  150.00,  'Full single-day gym floor and strength equipment access.', TRUE),
    ('Week Access',    7,  500.00,  '7 consecutive days of unlimited gym and strength training access.', TRUE),
    ('Month Access',   30, 1500.00, '30 days of unlimited iron, cardio, and strength zone access.', TRUE),
    ('90-Days Access', 90, 4000.00, '90-day quarterly transformation pass with full facility access.', TRUE)
ON CONFLICT (LOWER(TRIM(name))) DO NOTHING;
