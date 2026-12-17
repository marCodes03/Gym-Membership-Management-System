# Feature 04 Technical Specifications: Two-Way QR Attendance System (`04-two-way-qr-attendance-specs.md`)

> **Sprint / Module:** Sprint 4 — `04-two-way-qr-attendance`  
> **Companion Requirements:** [`04-two-way-qr-attendance-requirements.md`](./04-two-way-qr-attendance-requirements.md)  
> **Interactive Prototype:** [`design/prototype.html`](./design/prototype.html)

---

## 1. Database Schema Architecture (`UUID` vs. Natural `code` PKs)

Per [`rules/02-architecture-and-db.md`](../../../rules/02-architecture-and-db.md) and `UD-016`, the reference tables `attendance_scan_modes` and `attendance_statuses` use **uppercase natural string codes (`code VARCHAR(30) PRIMARY KEY`)** for internal business logic paired with a **user-friendly `description VARCHAR(100) NOT NULL`** for UI display, while `attendance_logs` uses a **`UUID` (`gen_random_uuid()`)** primary key. The establishment's active Static Gym Venue QR token (`venue_qr_token`) is stored in the singleton `gym_settings` table (`id = 1`).

```mermaid
erDiagram
    MEMBERS ||--o{ ATTENDANCE_LOGS : "logs visits (member_id)"
    MEMBER_SUBSCRIPTIONS ||--o{ ATTENDANCE_LOGS : "verified against (subscription_id)"
    ATTENDANCE_SCAN_MODES ||--o{ ATTENDANCE_LOGS : "classifies direction (scan_mode_code)"
    ATTENDANCE_STATUSES ||--o{ ATTENDANCE_LOGS : "records outcome (status_code)"
    USERS ||--o{ ATTENDANCE_LOGS : "scanned_by_user_id (nullable for self-scan)"

    ATTENDANCE_SCAN_MODES {
        varchar code PK "'STAFF_SCANNED_MEMBER', 'MEMBER_SCANNED_GYM', 'STAFF_MANUAL_LOOKUP' (Logic)"
        varchar description "'Scanned by Staff (Member QR)', 'Self Check-In (Scanned Gym QR)', 'Front-Desk Lookup' (Display)"
    }

    ATTENDANCE_STATUSES {
        varchar code PK "'GRANTED', 'DENIED_EXPIRED', 'DENIED_FROZEN', 'DENIED_PENDING', 'DENIED_NO_PLAN' (Logic)"
        varchar description "'Access Granted', 'Denied — Membership Expired', etc. (Display)"
    }

    ATTENDANCE_LOGS {
        uuid id PK "gen_random_uuid()"
        uuid member_id FK "References members(id) ON DELETE CASCADE"
        uuid subscription_id FK "Nullable FK to member_subscriptions(id)"
        varchar scan_mode_code FK "References attendance_scan_modes(code)"
        varchar status_code FK "References attendance_statuses(code)"
        varchar plan_name_snapshot "Plan name at time of scan"
        integer days_remaining_snapshot "Days left at time of scan"
        varchar denial_reason "Humanized explanation when status_code != 'GRANTED'"
        uuid scanned_by_user_id FK "Nullable FK to users(id) when Staff/Owner scans"
        timestamptz checked_in_at "NOT NULL DEFAULT NOW()"
    }

    GYM_SETTINGS {
        integer id PK "Singleton CHECK (id = 1)"
        varchar gym_name "Default 'Mad Max Gym'"
        varchar venue_qr_token "Active Static Gym Venue QR token (e.g., GYM-VENUE-MM-2026-A9F2)"
        timestamptz venue_qr_updated_at
        uuid venue_qr_updated_by FK "References users(id)"
    }
```

---

## 2. Unified Two-Way QR Attendance ACID Verification Flow

Both **Direction 1 (Staff scans Member QR / Manual Lookup)** and **Direction 2 (Member scans Static Gym Venue QR)** invoke the same reusable transactional service method `processQrAttendanceCheckIn()` in `backend/src/services/qrAttendance.service.js`:

```mermaid
flowchart TD
    ScanIn["Incoming Scan Request\nDirection 1: { qr_or_code } (Staff/Owner/Admin)\nDirection 2: { venue_qr_token } (Authenticated Member)"] --> ValidateSource{"Direction 2: Does venue_qr_token\nmatch gym_settings.venue_qr_token?"}
    ValidateSource -- "Mismatch" --> ErrOutdated["Return Error: 'Invalid or outdated Gym Venue QR code.\nPlease scan the official QR poster at the front desk.'"]
    ValidateSource -- "Valid (or Direction 1)" --> ResolveMember["Resolve Member Row (by member_code, qr_token, phone, or auth user_id)"]
    ResolveMember --> CheckCooldown{"Existing 'GRANTED' Log in\nattendance_logs within last 5 minutes?"}
    CheckCooldown -- "Yes (<= 5 mins)" --> ReturnCooldown["Return cooldown_active = true + original checked_in_at\n(No duplicate insert, no double visit increment)"]
    CheckCooldown -- "No" --> LockSub["BEGIN Transaction: Lock latest member_subscriptions row FOR UPDATE"]
    LockSub --> EvalStatus{"Evaluate Subscription Status & End Date"}

    EvalStatus -- "status='ACTIVE' & end_date >= CURRENT_DATE" --> GrantAccess["Insert attendance_logs (status_code='GRANTED')\nIncrement members.total_visits + 1, set last_check_in_at = NOW()\nIf scan_mode='MEMBER_SCANNED_GYM' -> Notify Owner"]
    EvalStatus -- "status='FROZEN'" --> DenyFrozen["Insert attendance_logs (status_code='DENIED_FROZEN')\nDispatch Owner In-App Notification (ATTENDANCE_ALERT)"]
    EvalStatus -- "status='PENDING'" --> DenyPending["Insert attendance_logs (status_code='DENIED_PENDING')\nDispatch Owner In-App Notification (ATTENDANCE_ALERT)"]
    EvalStatus -- "status='EXPIRED' or end_date < CURRENT_DATE" --> DenyExpired["Auto-transition subscription to 'EXPIRED' if past end_date\nInsert attendance_logs (status_code='DENIED_EXPIRED')\nDispatch Owner In-App Notification (ATTENDANCE_ALERT)"]
    EvalStatus -- "No Subscription / CANCELLED" --> DenyNoPlan["Insert attendance_logs (status_code='DENIED_NO_PLAN')\nDispatch Owner In-App Notification (ATTENDANCE_ALERT)"]
```

---

## 3. REST API Endpoint Specifications (`/api/v1/attendance`)

| Method | Endpoint Path | Allowed Roles | Request Payload / Query Params | Transactional Behavior & Response Envelope |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/attendance/scan-member` | `ADMIN`, `OWNER`, `STAFF` | `{ qr_or_code, scan_mode_code: 'STAFF_SCANNED_MEMBER' \| 'STAFF_MANUAL_LOOKUP' }` | Direction 1: Resolves member by `MEM-YYYY-XXXX`, 4-digit suffix, `qr_token`, or `phone`, enforces 5-minute cooldown, validates active plan (`FOR UPDATE`), and logs attendance. |
| `POST` | `/api/v1/attendance/scan-venue` | `MEMBER` | `{ venue_qr_token }` | Direction 2: Verifies `venue_qr_token` against `gym_settings.venue_qr_token`, enforces 5-minute cooldown, validates the member's active subscription (`FOR UPDATE`), logs attendance (`'MEMBER_SCANNED_GYM'`), and notifies `OWNER`. |
| `GET` | `/api/v1/attendance/logs` | `ADMIN`, `OWNER`, `STAFF` | `?period=today\|7d\|month&scan_mode=ALL\|...&status=ALL\|GRANTED\|DENIED&search=` | Returns paginated attendance ledger with `attendance_scan_modes.description`, `attendance_statuses.description`, and today's KPI counts. |
| `GET` | `/api/v1/attendance/my-history` | `MEMBER` | `?page=1&limit=20` | Returns the authenticated member's personal check-in history and Member QR Pass payload (`member_code`, `qr_token`). |
| `GET` | `/api/v1/attendance/venue-qr` | `ADMIN`, `OWNER`, `STAFF` | None | Returns the current `venue_qr_token`, `gym_name`, and `venue_qr_updated_at` for rendering/printing `GymVenueQrModal`. |
| `POST` | `/api/v1/attendance/venue-qr/regenerate` | `ADMIN`, `OWNER` | None | Generates a new cryptographic `venue_qr_token` (`GYM-VENUE-MM-YYYY-<random>`), updates `gym_settings`, and records `audit_logs`. Strictly blocked for `STAFF`. |

---

## 4. PostgreSQL Relational DDL Specification (`004_two_way_qr_attendance.sql`)

```sql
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

-- 3. Transactional Entity Table: Attendance Logs (UUID Primary Key)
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
```

---

## 5. Reusable Code Architecture (`backend/`, `frontend/`, `mobile/`)

1. **Zero-Dependency ISO/IEC 18004 SVG QR Code Generator (`utils/qrCode.js` & `components/common/QrCodeSvg.jsx`):**
   * Shared identically between `frontend/` (Web) and `mobile/` (Ionic React) to render both:
     * **Personal Member QR Pass (`MEM-YYYY-XXXX`)** inside `MemberPassModal` and the Member Portal hero card.
     * **Static Gym Venue QR Poster (`GYM-VENUE-MM-2026-...`)** inside `GymVenueQrModal`.
2. **Reusable Camera QR Scanner Component (`components/common/QrCameraScanner.jsx`):**
   * Single parameterized scanner component used in two modes:
     * `mode="SCAN_MEMBER"` (used by `Front Desk Staff`, `Gym Owner`, and `Administrator` on `/attendance` to scan arriving members' QR codes).
     * `mode="SCAN_VENUE"` (used by `Gym Member` on `/member-portal` to scan the Static Gym Venue QR poster).
3. **`@media print` Print Isolation Styles (`index.css`):**
   * `.print-qr-pass` and `.print-venue-poster` isolate `MemberPassModal` and `GymVenueQrModal` during printing so backoffice sidebars and buttons never appear on printed passes or entrance posters.
