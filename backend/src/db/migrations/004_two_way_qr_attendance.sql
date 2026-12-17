-- Sprint 4: Two-Way QR Attendance System & Singleton Gym Venue QR Settings

-- 1. Reference Table: Attendance Scan Modes (Code for Logic, Description for UI Display)
CREATE TABLE IF NOT EXISTS attendance_scan_modes (
    code VARCHAR(30) PRIMARY KEY,
    description VARCHAR(100) NOT NULL
);

INSERT INTO attendance_scan_modes (code, description) VALUES
('STAFF_SCANNED_MEMBER', 'Scanned by Staff (Member QR)'),
('MEMBER_SCANNED_GYM',   'Self Check-In (Scanned Gym QR)'),
('STAFF_MANUAL_LOOKUP',  'Front-Desk Lookup')
ON CONFLICT (code) DO NOTHING;

-- 2. Reference Table: Attendance Statuses (Code for Logic, Description for UI Display)
CREATE TABLE IF NOT EXISTS attendance_statuses (
    code VARCHAR(30) PRIMARY KEY,
    description VARCHAR(100) NOT NULL
);

INSERT INTO attendance_statuses (code, description) VALUES
('GRANTED',        'Access Granted'),
('DENIED_EXPIRED', 'Denied — Membership Expired'),
('DENIED_FROZEN',  'Denied — Membership Frozen'),
('DENIED_PENDING', 'Denied — Pending Front-Desk Approval'),
('DENIED_NO_PLAN', 'Denied — No Active Plan')
ON CONFLICT (code) DO NOTHING;

-- 3. Singleton Configuration Table: Gym Settings (Static Venue QR Token & Branch Profile)
CREATE TABLE IF NOT EXISTS gym_settings (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    gym_name VARCHAR(120) NOT NULL DEFAULT 'Mad Max Gym',
    branch_address VARCHAR(250) NOT NULL DEFAULT '2F Ironworks Commercial Center, Makati City',
    contact_phone VARCHAR(40) NOT NULL DEFAULT '+63 917 800 4420',
    operating_hours VARCHAR(120) NOT NULL DEFAULT 'Daily, 5:00 AM – 11:00 PM',
    venue_qr_token VARCHAR(120) NOT NULL,
    venue_qr_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    venue_qr_updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO gym_settings (id, gym_name, venue_qr_token)
VALUES (1, 'Mad Max Gym', 'GYM-VENUE-MM-2026-A9F2C418')
ON CONFLICT (id) DO NOTHING;

-- 4. Transactional Entity Table: Attendance Logs (UUID Primary Key)
CREATE TABLE IF NOT EXISTS attendance_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    subscription_id UUID REFERENCES member_subscriptions(id) ON DELETE SET NULL,
    scan_mode_code VARCHAR(30) NOT NULL REFERENCES attendance_scan_modes(code),
    status_code VARCHAR(30) NOT NULL REFERENCES attendance_statuses(code),
    plan_name_snapshot VARCHAR(80),
    days_remaining_snapshot INTEGER,
    denial_reason VARCHAR(250),
    scanned_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    checked_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attendance_logs_member_time
    ON attendance_logs (member_id, checked_in_at DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_logs_checked_in_at
    ON attendance_logs (checked_in_at DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_logs_status_mode
    ON attendance_logs (status_code, scan_mode_code, checked_in_at DESC);
