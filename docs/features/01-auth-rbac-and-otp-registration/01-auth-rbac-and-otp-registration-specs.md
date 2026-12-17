# Feature 01 Technical Specifications: Multi-Role Auth, 4-Role RBAC, Public Member Registration & Email SMTP OTP (`01-auth-rbac-and-otp-registration-specs.md`)

> **Sprint / Module:** Sprint 1 — `01-auth-rbac-and-otp-registration`  
> **Companion Requirements:** [`01-auth-rbac-and-otp-registration-requirements.md`](./01-auth-rbac-and-otp-registration-requirements.md)  
> **Interactive Prototype:** [`design/prototype.html`](./design/prototype.html)

---

## 1. Database Schema Architecture (`UUID` vs. Natural `code` PKs)

Per [`rules/02-architecture-and-db.md`](../../../rules/02-architecture-and-db.md), all lookup/reference tables (`roles`, `genders`, `otp_purposes`) use **uppercase natural string codes (`code VARCHAR(30) PRIMARY KEY`)**, while entity and transactional tables (`users`, `members`, `otp_verifications`, `notifications`, `audit_logs`) use **`UUID` (`gen_random_uuid()`)** primary keys. All personal names are stored across three structured columns (`first_name`, `middle_name`, `last_name`) per `UD-014`.

```mermaid
erDiagram
    ROLES ||--o{ USERS : "authorizes (role_code)"
    GENDERS ||--o{ MEMBERS : "classifies (gender_code)"
    USERS ||--o| MEMBERS : "links 1:1 for MEMBER role (user_id)"
    USERS ||--o{ OTP_VERIFICATIONS : "verifies (user_id)"
    OTP_PURPOSES ||--o{ OTP_VERIFICATIONS : "categorizes (purpose_code)"
    USERS ||--o{ NOTIFICATIONS : "receives (recipient_user_id)"
    USERS ||--o{ AUDIT_LOGS : "records (actor_user_id)"

    ROLES {
        varchar code PK "'ADMIN', 'OWNER', 'STAFF', 'MEMBER' (Business Logic)"
        varchar description "'Administrator', 'Gym Owner', 'Front Desk Staff', 'Gym Member' (UI Display)"
        timestamptz created_at
    }

    GENDERS {
        varchar code PK "'MALE', 'FEMALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY' (Business Logic)"
        varchar description "'Male', 'Female', 'Non-Binary', 'Prefer Not to Say' (UI Display)"
    }

    OTP_PURPOSES {
        varchar code PK "'REGISTRATION', 'PASSWORD_RESET' (Business Logic)"
        varchar description "'Email Verification', 'Password Reset Verification' (UI Display)"
    }

    USERS {
        uuid id PK "gen_random_uuid()"
        varchar first_name "NOT NULL (2-50 chars)"
        varchar middle_name "NULLABLE (max 50 chars)"
        varchar last_name "NOT NULL (2-50 chars)"
        varchar email UK "Lowercase login identifier"
        varchar password_hash "bcryptjs (salt >= 10)"
        varchar role_code FK "References roles(code)"
        boolean is_email_verified "Default true for staff, false for public reg until OTP"
        boolean is_active "Default true"
        timestamptz last_login_at
        timestamptz created_at
        timestamptz updated_at
    }

    MEMBERS {
        uuid id PK "gen_random_uuid()"
        uuid user_id FK "Unique nullable FK to users(id)"
        varchar member_code UK "Sequence MEM-YYYY-XXXX"
        varchar qr_token UK "Signed/Unique Member QR payload"
        varchar first_name "NOT NULL (2-50 chars)"
        varchar middle_name "NULLABLE (max 50 chars)"
        varchar last_name "NOT NULL (2-50 chars)"
        varchar email
        varchar phone UK "Normalized PH mobile"
        varchar gender_code FK "References genders(code)"
        date birth_date "Optional"
        boolean is_active "Default true"
        timestamptz created_at
        timestamptz updated_at
    }

    OTP_VERIFICATIONS {
        uuid id PK "gen_random_uuid()"
        uuid user_id FK "References users(id) ON DELETE CASCADE"
        varchar email "Target email address"
        varchar purpose_code FK "References otp_purposes(code)"
        varchar otp_hash "bcryptjs hash of 6-digit code"
        integer attempts "Default 0"
        integer max_attempts "Default 5"
        timestamptz expires_at "NOW() + 10 minutes"
        timestamptz consumed_at "NULL until used"
        timestamptz created_at
    }
```

---

## 2. Authentication & Email SMTP OTP Workflow Diagrams

### 2.1. Public Member Registration (`/register`) & 6-Digit Email SMTP OTP Flow

```mermaid
sequenceDiagram
    autonumber
    actor M as Prospective Member (/register)
    participant API as Express API (/api/v1/auth)
    participant DB as PostgreSQL 16 (ACID)
    participant SMTP as Nodemailer SMTP Mailer

    M->>API: POST /api/v1/auth/register (first_name, middle_name, last_name, email, phone, gender_code, password)
    API->>DB: BEGIN Transaction
    DB-->>API: Check unique email in users & unique phone in members
    API->>DB: Insert unverified user (role_code='MEMBER', is_email_verified=false)
    API->>DB: Generate 6-digit OTP, hash with bcryptjs, insert into otp_verifications (10m expiry)
    API->>DB: COMMIT
    API->>SMTP: Send HTML Email ("Mad Max Gym - Email Verification Code")
    API-->>M: HTTP 201 Created (requires_otp: true, expires_in_seconds: 600, resend_cooldown: 60)

    M->>API: POST /api/v1/auth/verify-registration-otp (email, otp_code)
    API->>DB: BEGIN Transaction (SELECT otp_verifications FOR UPDATE)
    DB-->>API: Validate consumed_at IS NULL, expires_at > NOW(), attempts < 5, bcrypt.compare(otp_code)
    API->>DB: Update otp_verifications.consumed_at = NOW(), users.is_email_verified = true
    API->>DB: Generate MEM-YYYY-XXXX via nextval('member_code_seq') & insert/activate members row
    API->>DB: Insert Owner In-App Notification (type_code='NEW_MEMBER_REGISTERED')
    API->>DB: COMMIT
    API-->>M: HTTP 200 OK (JWT token, user, member_code -> Redirect to /member-portal)
```

### 2.2. Dedicated Forgot Password Page (`/forgot-password`) 3-Step Flow

```mermaid
flowchart TD
    Start["User Opens /forgot-password Page"] --> Step1["Step 1: Enter Registered Email Address *"]
    Step1 --> SubmitEmail["POST /api/v1/auth/forgot-password"]
    SubmitEmail --> CheckUser{"Email Exists & Account Active?"}
    CheckUser -- "Not Found (404)" --> Err404["Inline Error: No registered account found for '{email}'"]
    CheckUser -- "Deactivated (403)" --> Err403["Banner Error: Account deactivated"]
    CheckUser -- "Valid" --> SendOtp["Generate 6-Digit OTP (10m TTL) & Send SMTP Email\n'Mad Max Gym - Password Reset Verification Code'"]
    SendOtp --> Step2["Step 2 on Page: Enter 6-Digit OTP + New Password * + Confirm Password *"]
    Step2 --> SubmitReset["POST /api/v1/auth/reset-password"]
    SubmitReset --> CheckOtp{"OTP Valid, Unexpired & <= 5 Tries?"}
    CheckOtp -- "Invalid / Expired" --> OtpErr["Increment attempts; Show Remaining Tries or Expired Error"]
    CheckOtp -- "Valid" --> UpdatePass["ACID: Mark OTP Consumed + Update bcryptjs password_hash + Audit Log"]
    UpdatePass --> Step3["Step 3 on Page: Password Reset Complete Card -> Return to /login"]
```

---

## 3. Transactional HTML Email Template Specification (`backend/src/services/email.service.js`)

Below is the canonical HTML structure generated by `buildOtpEmailHtml({ firstName, otpCode, purposeCode })` in `email.service.js`, modeled directly after the user's reference transactional email (`UD-014`):

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:32px 16px;background-color:#F8FAFC;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
  <div style="max-width:520px;margin:0 auto;background-color:#FFFFFF;border:1px solid #E5E7EB;border-radius:12px;padding:36px 32px;box-shadow:0 1px 3px rgba(11,13,17,0.05);">
    <!-- Centered Brand Header (mad-max-logo.svg) -->
    <div style="text-align:center;margin-bottom:28px;">
      <img src="{{APP_BASE_URL}}/assets/mad-max-logo.svg" alt="Mad Max Gym" style="height:56px;width:auto;display:inline-block;" />
    </div>

    <!-- Action Title -->
    <h1 style="margin:0 0 16px 0;font-size:22px;font-weight:700;color:#0B0D11;">
      {{TITLE}} <!-- "Verify Your Email Address" OR "Reset Your Password" -->
    </h1>

    <!-- Greeting & Instructions -->
    <p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#374151;">
      Hello {{FIRST_NAME}},
    </p>
    <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#374151;">
      {{BODY_TEXT}}
    </p>

    <!-- Centered Spaced 6-Digit OTP Box -->
    <div style="text-align:center;margin:28px 0;">
      <div style="display:inline-block;background-color:#F1F5F9;border:1px dashed #CBD5E1;border-radius:8px;padding:16px 32px;">
        <span style="font-family:'Geist Mono','Roboto Mono','Courier New',monospace;font-size:28px;font-weight:800;letter-spacing:0.35em;color:#2563EB;">
          {{SPACED_OTP}} <!-- e.g. "6 3 2 1 7 8" -->
        </span>
      </div>
    </div>

    <!-- Expiration & Safety Disclaimer -->
    <p style="margin:24px 0 28px 0;font-size:13px;line-height:1.6;color:#64748B;">
      This code will expire in 10 minutes. If you did not make this request, you can safely ignore this email.
    </p>

    <!-- Divider & Transactional Mailer Footer -->
    <hr style="border:none;border-top:1px solid #F1F5F9;margin:0 0 16px 0;" />
    <p style="margin:0;text-align:center;font-size:12px;color:#94A3B8;">
      Mad Max Gym Transactional Mailer
    </p>
  </div>
</body>
</html>
```

---

## 4. REST API Endpoint Specifications (`/api/v1/auth` & `/api/v1/staff`)

| Method | Endpoint Path | Auth / Allowed Roles | Rate Limiter | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/login` | Public | 5 failed / 15m (`skipSuccessfulRequests: true`) | Authenticate `ADMIN`, `OWNER`, `STAFF`, or `MEMBER`; intercepts unverified `MEMBER` to send OTP. |
| `POST` | `/api/v1/auth/register` | Public | 5 requests / 15m | Step 1 of Public Member Registration (`first_name`, `middle_name`, `last_name`, `email`, `phone`, `gender_code`, `birth_date`, `password`); sends 6-digit Registration OTP via SMTP. |
| `POST` | `/api/v1/auth/verify-registration-otp` | Public | 10 requests / 15m | Step 2 of Public Member Registration; verifies 6-digit OTP, assigns `MEM-YYYY-XXXX`, notifies `OWNER`, and returns JWT. |
| `POST` | `/api/v1/auth/resend-otp` | Public | 60s per email + 5 / 15m | Re-generates and dispatches a fresh 6-digit OTP email for `'REGISTRATION'` or `'PASSWORD_RESET'`. |
| `POST` | `/api/v1/auth/forgot-password` | Public | 5 requests / 15m | Step 1 of `/forgot-password` page; sends 6-digit Password Reset OTP via SMTP. |
| `POST` | `/api/v1/auth/reset-password` | Public | 10 requests / 15m | Step 2 of `/forgot-password` page; verifies 6-digit OTP and updates `password_hash`. |
| `GET` | `/api/v1/auth/me` | `ADMIN`, `OWNER`, `STAFF`, `MEMBER` | Standard API | Validates Bearer JWT, confirms `is_active = true`, and returns current user + member profile. |
| `GET` | `/api/v1/staff` | `ADMIN`, `OWNER` | Standard API | Paginated & filterable directory of backoffice accounts (`ADMIN`, `OWNER`, `STAFF`). |
| `POST` | `/api/v1/staff` | `ADMIN`, `OWNER` | Standard API | Create backoffice user (`first_name`, `middle_name`, `last_name`, `email`, `role_code`, `password`). `OWNER` restricted to `role_code = 'STAFF'`. |
| `PUT` | `/api/v1/staff/:id` | `ADMIN`, `OWNER` | Standard API | Update backoffice user details/status (`first_name`, `middle_name`, `last_name`, `email`, `role_code`, `is_active`). Enforces hierarchy & self-lockout guard. |
| `POST` | `/api/v1/staff/:id/reset-password` | `ADMIN`, `OWNER` | Standard API | Direct password reset for a backoffice account (`OWNER` restricted to resetting `STAFF`). |

---

## 5. PostgreSQL Relational DDL Specification (`001_auth_rbac_and_otp.sql`)

```sql
-- 1. Concurrency-Safe Member Code Sequence (MEM-YYYY-XXXX)
CREATE SEQUENCE IF NOT EXISTS member_code_seq START WITH 1 INCREMENT BY 1;

-- 2. Reference Table: Roles (Natural Code PK for Logic + User-Friendly Description for UI Display)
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
ON CONFLICT (code) DO NOTHING;

-- 3. Reference Table: Genders (Natural Code PK for Logic + User-Friendly Description for UI Display)
CREATE TABLE IF NOT EXISTS genders (
    code VARCHAR(30) PRIMARY KEY,
    description VARCHAR(100) NOT NULL
);

INSERT INTO genders (code, description) VALUES
('MALE',              'Male'),
('FEMALE',            'Female'),
('NON_BINARY',        'Non-Binary'),
('PREFER_NOT_TO_SAY', 'Prefer Not to Say')
ON CONFLICT (code) DO NOTHING;

-- 4. Reference Table: OTP Purposes (Natural Code PK for Logic + User-Friendly Description for UI Display)
CREATE TABLE IF NOT EXISTS otp_purposes (
    code VARCHAR(30) PRIMARY KEY,
    description VARCHAR(100) NOT NULL
);

INSERT INTO otp_purposes (code, description) VALUES
('REGISTRATION',   'Email Verification'),
('PASSWORD_RESET', 'Password Reset Verification')
ON CONFLICT (code) DO NOTHING;

-- 5. Entity Table: Users (UUID Primary Key + Structured Name Columns)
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

CREATE INDEX IF NOT EXISTS idx_users_email ON users(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_role_code ON users(role_code);

-- 6. Entity Table: Members (UUID Primary Key + Structured Name Columns)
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

CREATE INDEX IF NOT EXISTS idx_members_phone ON members(phone);
CREATE INDEX IF NOT EXISTS idx_members_member_code ON members(member_code);

-- 7. Transactional Table: OTP Verifications (UUID Primary Key)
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

CREATE INDEX IF NOT EXISTS idx_otp_user_purpose ON otp_verifications(user_id, purpose_code, created_at DESC);
```

---

## 6. Reusable Code Architecture (`backend/`, `frontend/`, `mobile/`)

To enforce [`rules/02-architecture-and-db.md` (Section 3: Mandatory Code Reusability)](../../../rules/02-architecture-and-db.md):

1. **Shared Validation & Formatting Module (`utils/validators.js`):**
   * `validateStructuredName({ first_name, middle_name, last_name })`: Reused across Public Member Registration (`/register`), Backoffice Team Drawer (`StaffDrawer`), and Member Directory Drawer (`MemberDrawer`).
   * `formatFullName({ first_name, middle_name, last_name })`: Consistently formats `"Juan D. Dela Cruz"` or `"Juan Santos Dela Cruz"` across tables, headers, notifications, and receipts.
   * `validatePasswordStrength(password)` and `validateEmailFormat(email)`: Shared across Login, Registration, Forgot Password Page, and Staff Password Reset.
2. **Reusable 6-Digit OTP Input Component (`OtpCodeInput.jsx`):**
   * Single parameterized component reused on both the **Public Member Registration Page (`/register` Step 2)** and the **Dedicated Forgot Password Page (`/forgot-password` Step 2)** on Web (`frontend/`) and Ionic Mobile (`mobile/`).
   * Handles 6-box digit rendering, auto-advance on keypress, backspace focus movement, full 6-digit clipboard paste, error shake state, and countdown timer display.
3. **Reusable Password Field with Eye Toggle (`PasswordInput.jsx`):**
   * Single reusable component providing label, required asterisk `*`, `type="password"` $\leftrightarrow$ `type="text"` SVG eye-icon toggle, and inline validation message—reused across `/login`, `/register`, `/forgot-password`, `StaffDrawer`, and `ResetPasswordModal`.
