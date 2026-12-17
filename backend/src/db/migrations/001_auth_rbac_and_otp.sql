-- Sprint 1 Migration: Auth, 4-Role RBAC, Public Member Registration, Email SMTP OTP, Notifications & Audit Logs
-- Enforces UUID PKs for entity/transactional tables & natural code + user-friendly description for reference tables (UD-016).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Concurrency-Safe Member Code Sequence (MEM-YYYY-XXXX)
CREATE SEQUENCE IF NOT EXISTS member_code_seq START WITH 1 INCREMENT BY 1;

-- 2. Reference Table: Roles
CREATE TABLE IF NOT EXISTS roles (
    code VARCHAR(30) PRIMARY KEY,
    description VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO roles (code, description) VALUES
('ADMIN',  'Administrator'),
('OWNER',  'Gym Owner'),
('STAFF',  'Front Desk Staff'),
('MEMBER', 'Gym Member')
ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description;

-- 3. Reference Table: Genders
CREATE TABLE IF NOT EXISTS genders (
    code VARCHAR(30) PRIMARY KEY,
    description VARCHAR(100) NOT NULL
);

INSERT INTO genders (code, description) VALUES
('MALE',              'Male'),
('FEMALE',            'Female'),
('NON_BINARY',        'Non-Binary'),
('PREFER_NOT_TO_SAY', 'Prefer Not to Say')
ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description;

-- 4. Reference Table: OTP Purposes
CREATE TABLE IF NOT EXISTS otp_purposes (
    code VARCHAR(30) PRIMARY KEY,
    description VARCHAR(100) NOT NULL
);

INSERT INTO otp_purposes (code, description) VALUES
('REGISTRATION',   'Email Verification'),
('PASSWORD_RESET', 'Password Reset Verification')
ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description;

-- 5. Reference Table: Notification Types
CREATE TABLE IF NOT EXISTS notification_types (
    code VARCHAR(30) PRIMARY KEY,
    description VARCHAR(100) NOT NULL
);

INSERT INTO notification_types (code, description) VALUES
('NEW_REGISTRATION_OR_REQUEST', 'New Registration & Plan Request'),
('SUBSCRIPTION_EXPIRY_ALERT',   'Expiring Soon & Expired Membership'),
('ATTENDANCE_ALERT',            'QR Attendance & Denied Entry Alert'),
('STAFF_ACTION_AUDIT',          'Front-Desk Staff Action')
ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description;

-- 6. Entity Table: Users (UUID PK + Structured Name Columns per UD-014)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name VARCHAR(50) NOT NULL,
    middle_name VARCHAR(50),
    last_name VARCHAR(50) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role_code VARCHAR(30) NOT NULL REFERENCES roles(code),
    is_email_verified BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_role_code ON users (role_code);

-- 7. Entity Table: Members (UUID PK + Structured Name Columns per UD-014)
CREATE TABLE IF NOT EXISTS members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
    member_code VARCHAR(30) UNIQUE,
    qr_token VARCHAR(120) UNIQUE,
    first_name VARCHAR(50) NOT NULL,
    middle_name VARCHAR(50),
    last_name VARCHAR(50) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(30) UNIQUE NOT NULL,
    gender_code VARCHAR(30) NOT NULL REFERENCES genders(code),
    birth_date DATE,
    total_visits INTEGER NOT NULL DEFAULT 0,
    last_check_in_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_members_phone ON members (phone);
CREATE INDEX IF NOT EXISTS idx_members_member_code ON members (member_code);

-- 8. Transactional Table: OTP Verifications (UUID PK)
CREATE TABLE IF NOT EXISTS otp_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    purpose_code VARCHAR(30) NOT NULL REFERENCES otp_purposes(code),
    otp_hash VARCHAR(255) NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_user_purpose ON otp_verifications (user_id, purpose_code, created_at DESC);

-- 9. Transactional Table: Owner In-App Notifications (UUID PK)
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type_code VARCHAR(30) NOT NULL REFERENCES notification_types(code),
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    related_member_id UUID REFERENCES members(id) ON DELETE SET NULL,
    action_route VARCHAR(100) DEFAULT '/members',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
    ON notifications (recipient_user_id, is_read, created_at DESC);

-- 10. Transactional Table: System Audit Logs (UUID PK)
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_name_snapshot VARCHAR(160) NOT NULL,
    actor_role_description VARCHAR(100) NOT NULL,
    action_summary VARCHAR(160) NOT NULL,
    target_entity VARCHAR(100) NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC);
