-- Sprint 3: Membership Statuses, Freeze Reasons & Member Subscriptions

-- 1. Reference Table: Membership Statuses (Code for Logic, Description for UI Display)
INSERT INTO notification_types (code, description) VALUES
('NEW_PLAN_REQUEST', 'New Membership Plan Request')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS membership_statuses (
    code VARCHAR(30) PRIMARY KEY,
    description VARCHAR(100) NOT NULL
);

INSERT INTO membership_statuses (code, description) VALUES
('PENDING',   'Pending Approval'),
('ACTIVE',    'Active'),
('FROZEN',    'Frozen'),
('EXPIRED',   'Expired'),
('CANCELLED', 'Cancelled')
ON CONFLICT (code) DO NOTHING;

-- 2. Reference Table: Freeze Reasons (Code for Logic, Description for UI Dropdown Display per UD-019)
CREATE TABLE IF NOT EXISTS freeze_reasons (
    code VARCHAR(30) PRIMARY KEY,
    description VARCHAR(100) NOT NULL
);

INSERT INTO freeze_reasons (code, description) VALUES
('MEDICAL',       'Medical or Injury Recovery'),
('TRAVEL',        'Out-of-Town Travel / Vacation'),
('WORK_ACADEMIC', 'Work or Academic Schedule'),
('PERSONAL',      'Personal or Family Emergency'),
('OTHER',         'Other Approved Hold')
ON CONFLICT (code) DO NOTHING;

-- 3. Transactional Entity Table: Member Subscriptions (UUID Primary Key)
CREATE TABLE IF NOT EXISTS member_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES membership_plans(id),
    plan_name_snapshot VARCHAR(80) NOT NULL,
    duration_days_snapshot INTEGER NOT NULL CHECK (duration_days_snapshot >= 1),
    plan_price_at_purchase NUMERIC(10, 2) NOT NULL CHECK (plan_price_at_purchase >= 0),
    status_code VARCHAR(30) NOT NULL REFERENCES membership_statuses(code),
    start_date DATE,
    end_date DATE,
    frozen_at TIMESTAMPTZ,
    frozen_days INTEGER NOT NULL DEFAULT 0 CHECK (frozen_days >= 0),
    freeze_reason_code VARCHAR(30) REFERENCES freeze_reasons(code),
    freeze_notes VARCHAR(200),
    cancel_reason VARCHAR(250),
    notes VARCHAR(250),
    approved_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_member_subscriptions_member_status
    ON member_subscriptions (member_id, status_code, end_date DESC);

CREATE INDEX IF NOT EXISTS idx_member_subscriptions_status_end_date
    ON member_subscriptions (status_code, end_date ASC);

-- Seed an initial Active Month Access subscription for demo member MEM-2026-0001 if none exists
INSERT INTO member_subscriptions (
    member_id, plan_id, plan_name_snapshot, duration_days_snapshot,
    plan_price_at_purchase, status_code, start_date, end_date, notes
)
SELECT
    m.id,
    p.id,
    p.name,
    p.duration_days,
    p.price,
    'ACTIVE',
    CURRENT_DATE - INTERVAL '5 days',
    CURRENT_DATE + INTERVAL '24 days',
    'Initial seeded demo subscription'
FROM members m
CROSS JOIN membership_plans p
WHERE m.member_code = 'MEM-2026-0001'
  AND LOWER(p.name) = 'month access'
  AND NOT EXISTS (
      SELECT 1 FROM member_subscriptions ms WHERE ms.member_id = m.id
  );
