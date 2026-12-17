# Feature 05 Technical Specifications: Owner In-App Notification Center, Membership Analytics Dashboard & Admin System/SMTP Settings (`05-owner-notifications-dashboard-and-settings-specs.md`)

> **Sprint / Module:** Sprint 5 — `05-owner-notifications-dashboard-and-settings`  
> **Companion Requirements:** [`05-owner-notifications-dashboard-and-settings-requirements.md`](./05-owner-notifications-dashboard-and-settings-requirements.md)  
> **Interactive Prototype:** [`design/prototype.html`](./design/prototype.html)

---

## 1. Database Schema Architecture (`UUID` vs. Natural `code` PKs)

Per [`rules/02-architecture-and-db.md`](../../../rules/02-architecture-and-db.md) and `UD-016`, the reference table `notification_types` uses an **uppercase natural string code (`code VARCHAR(30) PRIMARY KEY`)** for business logic paired with a **user-friendly `description VARCHAR(100) NOT NULL`** for UI display, while `notifications` and `audit_logs` use **`UUID` (`gen_random_uuid()`)** primary keys. System-wide gym profile, Static Gym Venue QR token, and Email SMTP configuration live in the singleton `gym_settings` table (`id = 1`).

```mermaid
erDiagram
    NOTIFICATION_TYPES ||--o{ NOTIFICATIONS : "categorizes (type_code)"
    USERS ||--o{ NOTIFICATIONS : "receives (recipient_user_id)"
    MEMBERS ||--o{ NOTIFICATIONS : "references (related_member_id)"
    USERS ||--o{ AUDIT_LOGS : "performs (actor_user_id)"

    NOTIFICATION_TYPES {
        varchar code PK "'NEW_REGISTRATION_OR_REQUEST', 'SUBSCRIPTION_EXPIRY_ALERT', 'ATTENDANCE_ALERT', 'STAFF_ACTION_AUDIT'"
        varchar description "'New Registration & Plan Request', 'Expiring Soon & Expired Membership', etc. (UI Display)"
    }

    NOTIFICATIONS {
        uuid id PK "gen_random_uuid()"
        uuid recipient_user_id FK "References users(id) ON DELETE CASCADE (OWNER / ADMIN)"
        varchar type_code FK "References notification_types(code)"
        varchar title "Humanized notification headline"
        text message "Humanized detail message"
        uuid related_member_id FK "Nullable FK to members(id)"
        varchar action_route "Target route e.g. '/members' or '/attendance'"
        boolean is_read "DEFAULT FALSE"
        timestamptz read_at "NULL until read"
        timestamptz created_at "NOT NULL DEFAULT NOW()"
    }

    AUDIT_LOGS {
        uuid id PK "gen_random_uuid()"
        uuid actor_user_id FK "References users(id) ON DELETE SET NULL"
        varchar actor_name_snapshot "Frozen formatted full name"
        varchar actor_role_description "Frozen friendly role description"
        varchar action_summary "Humanized action title e.g. 'Regenerated Static Gym Venue QR'"
        varchar target_entity "e.g. 'Member Subscription', 'Membership Plan', 'SMTP Settings'"
        jsonb metadata "Structured before/after snapshot"
        timestamptz created_at "NOT NULL DEFAULT NOW()"
    }

    GYM_SETTINGS {
        integer id PK "Singleton CHECK (id = 1)"
        varchar gym_name "NOT NULL DEFAULT 'Mad Max Gym'"
        varchar contact_phone "NOT NULL"
        varchar address "NOT NULL"
        varchar operating_hours "DEFAULT '6:00 AM - 10:00 PM Daily'"
        integer expiring_soon_days "NOT NULL DEFAULT 3 CHECK (1..14)"
        varchar venue_qr_token "Active Static Gym Venue QR token"
        timestamptz venue_qr_updated_at
        timestamptz updated_at
    }
```

---

## 2. Reusable Notification Dispatcher & Analytics Aggregation Flow

```mermaid
flowchart TD
    subgraph EventSources["Transactional Domain Services (Sprints 1 to 4)"]
        E1["auth.service.js: Member Verified Email OTP"]
        E2["subscription.service.js: Member Requested Plan (PENDING)"]
        E3["subscription.service.js: Staff Approved / Froze / Unfroze Plan"]
        E4["qrAttendance.service.js: Member Scanned Gym QR or Entry Denied"]
        E5["expiryEvaluator: Active Subscription <= 3 Days Left or Expired"]
    end

    E1 & E2 & E3 & E4 & E5 --> Dispatcher["notification.service.js -> dispatchOwnerNotification()"]
    Dispatcher --> InsertRows["Insert into notifications for active OWNER & ADMIN users"]
    InsertRows --> ClientFeed["Consumed by NotificationContext (Web AppShell + Ionic Mobile)\n1. Top-Right NotificationBell + 540px NotificationDrawer\n2. Live Recent Notifications Card on /dashboard"]
```

---

## 3. REST API Endpoint Specifications (`/api/v1/notifications`, `/api/v1/dashboard`, `/api/v1/settings`)

| Method | Endpoint Path | Allowed Roles | Query / Request Payload | Behavior & Response Envelope |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/notifications` | `ADMIN`, `OWNER` | `?type_code=ALL\|...&unread_only=true\|false&limit=30` | Returns notifications joined with `notification_types(description)` plus `unread_count` (`tabular-nums`). |
| `PATCH` | `/api/v1/notifications/:id/read` | `ADMIN`, `OWNER` | None | Marks a single notification `is_read = true, read_at = NOW()`. |
| `PATCH` | `/api/v1/notifications/read-all` | `ADMIN`, `OWNER` | None | Marks all unread notifications for the authenticated user as read. |
| `GET` | `/api/v1/dashboard/summary` | `ADMIN`, `OWNER` | `?period=today\|7d\|month\|all` | Returns KPI cards, Peak Check-In Hours (`6 AM`–`10 PM`), Active Plan Distribution, Recent Notifications, and the Expiring Soon / Pending Requests Action Table. |
| `GET` | `/api/v1/settings/profile` | `ADMIN`, `OWNER` | None | Returns Gym Profile fields (`gym_name`, `contact_phone`, `address`, `operating_hours`, `expiring_soon_days`, `venue_qr_token`). |
| `PUT` | `/api/v1/settings/profile` | `ADMIN`, `OWNER` | `{ gym_name, contact_phone, address, operating_hours, expiring_soon_days }` | Updates gym profile settings and logs an entry in `audit_logs`. |
| `GET` | `/api/v1/settings/audit-logs` | `ADMIN` | `?page=1&limit=50&search=` | **Admin-Only:** Returns paginated `audit_logs` sorted by `created_at DESC`. |

---

## 4. PostgreSQL Relational DDL Specification (`005_notifications_dashboard_and_settings.sql`)

```sql
-- 1. Reference Table: Notification Types (Code for Logic, Description for UI Display per UD-016)
CREATE TABLE IF NOT EXISTS notification_types (
    code VARCHAR(30) PRIMARY KEY,
    description VARCHAR(100) NOT NULL
);

INSERT INTO notification_types (code, description) VALUES
('NEW_REGISTRATION_OR_REQUEST', 'New Registration & Plan Request'),
('SUBSCRIPTION_EXPIRY_ALERT',   'Expiring Soon & Expired Membership'),
('ATTENDANCE_ALERT',            'QR Attendance & Denied Entry Alert'),
('STAFF_ACTION_AUDIT',          'Front-Desk Staff Action')
ON CONFLICT (code) DO NOTHING;

-- 2. Transactional Entity Table: Notifications (UUID Primary Key)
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

-- 3. Transactional Entity Table: System Audit Logs (UUID Primary Key)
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

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
    ON audit_logs (created_at DESC);

-- 4. Singleton Table: Gym Profile & Static Venue QR Settings (id = 1)
-- Note (UD-024): Email SMTP credentials live strictly in server-side .env and are never stored or exposed here.
CREATE TABLE IF NOT EXISTS gym_settings (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    gym_name VARCHAR(100) NOT NULL DEFAULT 'Mad Max Gym',
    contact_phone VARCHAR(30) NOT NULL DEFAULT '0917-800-9900',
    address VARCHAR(200) NOT NULL DEFAULT '2nd Floor Iron Forge Bldg., Quezon Ave., Metro Manila',
    operating_hours VARCHAR(100) NOT NULL DEFAULT '6:00 AM – 10:00 PM Daily',
    expiring_soon_days INTEGER NOT NULL DEFAULT 3 CHECK (expiring_soon_days >= 1 AND expiring_soon_days <= 14),
    venue_qr_token VARCHAR(120) NOT NULL DEFAULT 'GYM-VENUE-MM-2026-A9F2',
    venue_qr_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO gym_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
```

---

## 5. Reusable Code Architecture (`backend/`, `frontend/`, `mobile/`)

1. **`NotificationContext` & `useNotifications()` Hook:**
   * Shared identically between `frontend/` (Web) and `mobile/` (Ionic React), providing `notifications`, `unreadCount`, `markAsRead(id)`, `markAllAsRead()`, and category filtering to both the top-right `NotificationBell` / 540px `NotificationDrawer` and the `/dashboard` Recent Notifications panel.
2. **Reusable First-Column `KebabMenu` & 540px `Drawer` Primitives:**
   * `NotificationDrawer` reuses the 540px `Drawer` shell, while the Dashboard Action Table and System Audit Logs table reuse the first-column (`Name`) `KebabMenu` component (`UD-015`).
