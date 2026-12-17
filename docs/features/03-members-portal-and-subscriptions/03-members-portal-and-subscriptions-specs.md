# Feature 03 Technical Specifications: Member Directory, Dedicated Member Landing Portal & Subscription Lifecycle (`03-members-portal-and-subscriptions-specs.md`)

> **Sprint / Module:** Sprint 3 — `03-members-portal-and-subscriptions`  
> **Companion Requirements:** [`03-members-portal-and-subscriptions-requirements.md`](./03-members-portal-and-subscriptions-requirements.md)  
> **Interactive Prototype:** [`design/prototype.html`](./design/prototype.html)

---

## 1. Database Schema Architecture (`UUID` vs. Natural `code` PKs)

Per [`rules/02-architecture-and-db.md`](../../../rules/02-architecture-and-db.md) and `UD-016` / `UD-019`, the reference tables `membership_statuses` and `freeze_reasons` use **uppercase natural string codes (`code VARCHAR(30) PRIMARY KEY`)** for business logic paired with a **user-friendly `description VARCHAR(100) NOT NULL`** for UI display, while `members` and `member_subscriptions` use **`UUID` (`gen_random_uuid()`)** primary keys.

```mermaid
erDiagram
    USERS ||--o| MEMBERS : "optional 1:1 portal login (user_id)"
    GENDERS ||--o{ MEMBERS : "classifies (gender_code)"
    MEMBERS ||--o{ MEMBER_SUBSCRIPTIONS : "holds (member_id)"
    MEMBERSHIP_PLANS ||--o{ MEMBER_SUBSCRIPTIONS : "templates (plan_id)"
    MEMBERSHIP_STATUSES ||--o{ MEMBER_SUBSCRIPTIONS : "governs (status_code)"
    FREEZE_REASONS ||--o{ MEMBER_SUBSCRIPTIONS : "documents hold (freeze_reason_code)"

    MEMBERSHIP_STATUSES {
        varchar code PK "'PENDING', 'ACTIVE', 'FROZEN', 'EXPIRED', 'CANCELLED' (Logic)"
        varchar description "'Pending Approval', 'Active', 'Frozen', 'Expired', 'Cancelled' (UI Display)"
    }

    FREEZE_REASONS {
        varchar code PK "'MEDICAL', 'TRAVEL', 'WORK_ACADEMIC', 'PERSONAL', 'OTHER' (Logic)"
        varchar description "'Medical or Injury Recovery', 'Out-of-Town Travel / Vacation', etc. (UI Display)"
    }

    MEMBERS {
        uuid id PK "gen_random_uuid()"
        uuid user_id FK "Unique nullable FK to users(id)"
        varchar member_code UK "Sequence MEM-YYYY-XXXX"
        varchar qr_token UK "Signed Member QR payload"
        varchar first_name "NOT NULL (2-50 chars)"
        varchar middle_name "NULLABLE (max 50 chars)"
        varchar last_name "NOT NULL (2-50 chars)"
        varchar email "NULLABLE for walk-ins"
        varchar phone UK "NOT NULL PH mobile"
        varchar gender_code FK "References genders(code)"
        date birth_date "NULLABLE"
        integer total_visits "DEFAULT 0"
        boolean is_active "DEFAULT TRUE"
        timestamptz created_at
        timestamptz updated_at
    }

    MEMBER_SUBSCRIPTIONS {
        uuid id PK "gen_random_uuid()"
        uuid member_id FK "References members(id) ON DELETE CASCADE"
        uuid plan_id FK "References membership_plans(id)"
        varchar plan_name_snapshot "Frozen plan name at enrollment"
        integer duration_days_snapshot "Frozen duration_days at enrollment"
        numeric plan_price_at_purchase "NUMERIC(10,2) Frozen VAT-inclusive price"
        varchar status_code FK "References membership_statuses(code)"
        date start_date "NULL while PENDING, set on activation"
        date end_date "NULL while PENDING, stacked on activation"
        timestamptz frozen_at "Set when status_code = 'FROZEN'"
        integer frozen_days "Cumulative frozen days extended (DEFAULT 0)"
        varchar freeze_reason_code FK "References freeze_reasons(code)"
        varchar freeze_notes "Optional max 200 chars"
        varchar cancel_reason "Set when status_code = 'CANCELLED'"
        uuid approved_by_user_id FK "References users(id)"
        timestamptz created_at
        timestamptz updated_at
    }
```

---

## 2. Subscription Lifecycle & ACID State Machine Diagrams

### 2.1. Pending Plan Request ($\to$ Owner Notification) & Date-Stacked Activation Flow

```mermaid
sequenceDiagram
    autonumber
    actor Mem as Gym Member (/member-portal)
    participant API as Express API (/api/v1)
    participant DB as PostgreSQL 16 (ACID FOR UPDATE)
    actor Staff as Staff / Gym Owner (/members)

    Mem->>API: POST /api/v1/member-portal/requests { plan_id }
    API->>DB: BEGIN Transaction (Lock member & existing PENDING row FOR UPDATE)
    DB-->>API: Snapshot plan (name, duration_days, price) & insert status_code='PENDING'
    API->>DB: Insert Owner In-App Notification (type_code='NEW_PLAN_REQUEST')
    API->>DB: COMMIT
    API-->>Mem: Show "Pending Approval" Banner on Member Portal

    Staff->>API: POST /api/v1/subscriptions/:id/approve
    API->>DB: BEGIN Transaction (Lock member's ACTIVE & PENDING subscriptions FOR UPDATE)
    DB-->>API: Check if member has current ACTIVE subscription with end_date >= CURRENT_DATE
    alt Has Active Subscription (Early Renewal Date-Stacking)
        API->>DB: Set start_date = current_end_date + 1, end_date = start_date + (duration_days - 1)
    else No Active Subscription (Immediate Activation)
        API->>DB: Set start_date = CURRENT_DATE, end_date = CURRENT_DATE + (duration_days - 1)
    end
    API->>DB: Update status_code = 'ACTIVE', approved_by_user_id = staff.id
    API->>DB: COMMIT
    API-->>Staff: Return updated subscription + Toast ("Membership is now Active")
```

### 2.2. Freeze (`freeze_reasons` Dropdown) & Unfreeze Date-Extension Math

```mermaid
flowchart TD
    ActiveSub["Subscription in 'ACTIVE' State"] --> ClickFreeze["Click '⋮ -> Freeze Membership'"]
    ClickFreeze --> SelectReason["Select Reason from freeze_reasons Dropdown\n(Medical, Travel, Work/Academic, Personal, Other)"]
    SelectReason --> LockFreeze["ACID FOR UPDATE: Set status_code='FROZEN',\nfrozen_at=NOW(), freeze_reason_code=$1"]
    LockFreeze --> FrozenState["Subscription in 'FROZEN' State\n(QR Attendance Paused)"]
    FrozenState --> ClickUnfreeze["Click '⋮ -> Unfreeze Membership'"]
    ClickUnfreeze --> ComputeDays["Compute elapsed_days = GREATEST(1, CURRENT_DATE - frozen_at::date)"]
    ComputeDays --> ExtendEnd["ACID FOR UPDATE: Set end_date = end_date + elapsed_days,\nfrozen_days = frozen_days + elapsed_days,\nfrozen_at = NULL, status_code = 'ACTIVE'"]
    ExtendEnd --> RestoredActive["Subscription Restored to 'ACTIVE' with Extended End Date"]
```

---

## 3. REST API Endpoint Specifications (`/api/v1/members`, `/api/v1/subscriptions`, `/api/v1/member-portal`)

| Method | Endpoint Path | Allowed Roles | Purpose & Transactional Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/members` | `ADMIN`, `OWNER`, `STAFF` | Paginated member directory with search (`name`, `member_code`, `phone`, `email`), status filter (`ALL`, `PENDING`, `ACTIVE`, `EXPIRING_SOON`, `FROZEN`, `EXPIRED`, `NO_PLAN`), and latest subscription summary. |
| `POST` | `/api/v1/members` | `ADMIN`, `OWNER`, `STAFF` | Confirm & activate a new walk-in member after the Review step (`first_name`, `middle_name`, `last_name`, `phone`, `gender_code`, `birth_date`, optional `create_portal_login`, `email`, `password`, and optional initial `plan_id`). Atomically assigns `MEM-YYYY-XXXX` and activates the initial subscription in one ACID transaction. |
| `PUT` | `/api/v1/members/:id` | `ADMIN`, `OWNER`, `STAFF` | Update member profile details (`first_name`, `middle_name`, `last_name`, `phone`, `email`, `gender_code`, `birth_date`). |
| `GET` | `/api/v1/members/:id/subscriptions` | `ADMIN`, `OWNER`, `STAFF` | Returns full chronological subscription history for a member, including `freeze_reasons.description` and snapshot prices. |
| `GET` | `/api/v1/subscriptions/reference-data` | `ADMIN`, `OWNER`, `STAFF`, `MEMBER` | Returns `membership_statuses(code, description)` and `freeze_reasons(code, description)` lookup arrays for UI dropdowns and badges. |
| `POST` | `/api/v1/subscriptions/enroll` | `ADMIN`, `OWNER`, `STAFF` | Direct enrollment or date-stacked renewal (`{ member_id, plan_id, notes }`) in a `FOR UPDATE` transaction. |
| `POST` | `/api/v1/subscriptions/:id/approve` | `ADMIN`, `OWNER`, `STAFF` | Approves a `PENDING` member plan request, computing stacked `start_date` and `end_date` and transitioning `status_code` to `'ACTIVE'`. |
| `POST` | `/api/v1/subscriptions/:id/freeze` | `ADMIN`, `OWNER`, `STAFF` | Freezes an `'ACTIVE'` subscription (`{ freeze_reason_code, freeze_notes }`) using `freeze_reasons(code)`. |
| `POST` | `/api/v1/subscriptions/:id/unfreeze` | `ADMIN`, `OWNER`, `STAFF` | Unfreezes a `'FROZEN'` subscription, extending `end_date` by elapsed frozen days. |
| `POST` | `/api/v1/subscriptions/:id/cancel` | `ADMIN`, `OWNER` | Cancels a subscription (`{ cancel_reason }`). Strictly blocked for `STAFF`. |
| `GET` | `/api/v1/member-portal/overview` | `MEMBER` | Returns the authenticated member's profile, active subscription countdown, pending request (if any), active plans catalog, and subscription history. |
| `POST` | `/api/v1/member-portal/requests` | `MEMBER` | Submits (or replaces) a `'PENDING'` plan request (`{ plan_id }`) and dispatches an Owner In-App Notification (`NEW_PLAN_REQUEST`). |
| `DELETE` | `/api/v1/member-portal/requests/:id` | `MEMBER` | Cancels the member's own `'PENDING'` plan request before front-desk approval. |
| `PUT` | `/api/v1/member-portal/profile` | `MEMBER` | Allows the authenticated member to update their own `first_name`, `middle_name`, `last_name`, `phone`, `gender_code`, and `birth_date`. |

---

## 4. PostgreSQL Relational DDL Specification (`003_members_and_subscriptions.sql`)

```sql
-- 1. Reference Table: Membership Statuses (Code for Logic, Description for UI Display)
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
```

---

## 5. Reusable Code Architecture (`backend/`, `frontend/`, `mobile/`)

1. **Shared Subscription Date & Countdown Calculator (`utils/subscriptionMath.js`):**
   * `calculateStackedValidity({ currentActiveSubscription, durationDays, referenceDate })`: Reused across `SubscriptionDrawer`, `ApproveRequestModal`, `RequestPlanModal`, and `subscription.service.js`.
   * `calculateUnfreezeExtension({ frozenAt, currentEndDate, referenceDate })`: Computes `elapsedFrozenDays` and `newExtendedEndDate` consistently on both server and client.
   * `getSubscriptionDisplayStatus(subscription)`: Returns the user-friendly display badge (`Active`, `Expiring Soon` when $\le 3$ days left, `Pending Approval`, `Frozen`, `Expired`, `Cancelled`, `No Plan`) and remaining day count.
2. **Reusable First-Column `KebabMenu` & 540px `Drawer` Primitives:**
   * `MembersPage` reuses the exact `KebabMenu`, `Drawer`, `DirtyGuardModal`, and `PasswordInput` components established in Features 01 and 02.
