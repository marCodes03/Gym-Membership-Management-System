# Feature 02 Technical Specifications: Dynamic Duration-Based Membership Plans Catalog (`02-dynamic-membership-plans-specs.md`)

> **Sprint / Module:** Sprint 2 — `02-dynamic-membership-plans`  
> **Companion Requirements:** [`02-dynamic-membership-plans-requirements.md`](./02-dynamic-membership-plans-requirements.md)  
> **Interactive Prototype:** [`design/prototype.html`](./design/prototype.html)  
> **Backlog Reference:** [`backlog.md`](../../../backlog.md) (`BL-001` — Visit/Session-Based Membership Packs)

---

## 1. Database Schema Architecture (`membership_plans`)

Per [`rules/02-architecture-and-db.md`](../../../rules/02-architecture-and-db.md), `membership_plans` is a domain entity table using a **`UUID` (`gen_random_uuid()`)** primary key. When a member requests or enrolls in a plan (`member_subscriptions` in Sprint 3), the plan's name, duration in days, and 12% VAT-inclusive price are snapshotted (`plan_name_snapshot`, `duration_days_snapshot`, `plan_price_at_purchase`) so future edits to `membership_plans` never mutate historical subscription records.

```mermaid
erDiagram
    USERS ||--o{ MEMBERSHIP_PLANS : "created_by / updated_by"
    MEMBERSHIP_PLANS ||--o{ MEMBER_SUBSCRIPTIONS : "enrolled via plan_id (snapshots price & duration)"

    MEMBERSHIP_PLANS {
        uuid id PK "gen_random_uuid()"
        varchar name UK "NOT NULL (2-80 chars, case-insensitive unique)"
        integer duration_days "NOT NULL (1 to 3650 days)"
        numeric price "NUMERIC(10,2) NOT NULL (> 0, 12% BIR VAT-Inclusive)"
        varchar description "NULLABLE (max 250 chars)"
        boolean is_active "NOT NULL DEFAULT TRUE"
        uuid created_by_user_id FK "References users(id)"
        timestamptz created_at
        timestamptz updated_at
    }

    MEMBER_SUBSCRIPTIONS {
        uuid id PK "gen_random_uuid()"
        uuid member_id FK "References members(id)"
        uuid plan_id FK "References membership_plans(id)"
        varchar plan_name_snapshot "Frozen plan name at enrollment"
        integer duration_days_snapshot "Frozen duration_days at enrollment"
        numeric plan_price_at_purchase "Frozen VAT-inclusive price at enrollment"
        varchar status_code FK "References membership_statuses(code)"
        date start_date
        date end_date
    }
```

---

## 2. Transaction & Validation Workflow Diagram

```mermaid
flowchart TD
    OpenPlans["User Opens Membership Plans (/plans)"] --> CheckRole{"Check Authenticated Role"}
    CheckRole -- "MEMBER" --> GuardRedirect["Route Guard: Show Warning Toast & Redirect to /member-portal"]
    CheckRole -- "STAFF" --> RenderReadOnly["Render Read-Only Catalog (Hide + Add Plan & Kebab Actions)"]
    CheckRole -- "ADMIN or OWNER" --> RenderFull["Render Full Catalog + First-Column Kebab Dropdown (⋮)"]

    RenderFull --> ClickAddOrEdit["Click '+ Add Membership Plan' or '⋮ -> Edit / Duplicate Plan'"]
    ClickAddOrEdit --> OpenDrawer["Open 540px PlanDrawer with Live 12% BIR VAT Breakdown"]
    OpenDrawer --> LiveVat["Live Math: Net = Price / 1.12 | VAT = Price - Net | Daily Rate = Price / Days"]
    LiveVat --> SubmitForm["Click 'Save Plan'"]
    SubmitForm --> ValidateInput{"Validate Name (2-80), Duration (1-3650), Price (>0)?"}
    ValidateInput -- "Invalid" --> InlineErr["Show Humanized Field Error (Zero HTTP Codes)"]
    ValidateInput -- "Valid" --> CheckDuplicate{"Case-Insensitive Name Unique?"}
    CheckDuplicate -- "Duplicate" --> DupErr["Show Banner Error: 'A membership plan with this name already exists.'"]
    CheckDuplicate -- "Unique" --> SaveDB["ACID INSERT / UPDATE membership_plans + Audit Log"]
    SaveDB --> ToastSuccess["Close Drawer, Refresh Table & Show Success Toast"]
```

---

## 3. Philippine BIR 12% VAT-Inclusive Calculation Formula

All plan prices in `membership_plans.price` are stored tax-inclusive (`NUMERIC(10,2)`). Both the backend (`utils/vatMath.js`) and frontend/mobile (`utils/formatters.js`) reuse the same deterministic calculation function:

$$\text{Net Vatable Sales} = \text{round}\left(\frac{\text{Price}}{1.12}, 2\right)$$
$$\text{VAT Amount (12\%)} = \text{round}\left(\text{Price} - \text{Net Vatable Sales}, 2\right)$$
$$\text{Effective Daily Rate} = \text{round}\left(\frac{\text{Price}}{\text{Duration Days}}, 2\right)$$

```javascript
// Shared Reusable Helper: utils/vatMath.js (Reused in Backend, Web frontend/ & Ionic mobile/)
export function computeBirVatBreakdown(vatInclusivePrice, durationDays = 1) {
  const gross = Number(vatInclusivePrice) || 0;
  const days = Math.max(1, parseInt(durationDays, 10) || 1);
  const netSales = Math.round((gross / 1.12) * 100) / 100;
  const vatAmount = Math.round((gross - netSales) * 100) / 100;
  const dailyRate = Math.round((gross / days) * 100) / 100;

  return {
    grossPrice: gross,
    netSales,
    vatAmount,
    dailyRate
  };
}
```

---

## 4. REST API Endpoint Specifications (`/api/v1/plans`)

| Method | Endpoint Path | Allowed Roles | Query / Body Parameters | Behavior & Response Envelope |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/plans` | `ADMIN`, `OWNER`, `STAFF`, `MEMBER` | `?search=&status=ALL\|ACTIVE\|INACTIVE` | Returns list of plans sorted by `duration_days ASC, price ASC` with computed `active_subscribers_count` and 12% VAT breakdown. For `MEMBER`, forces `is_active = true`. |
| `POST` | `/api/v1/plans` | `ADMIN`, `OWNER` | `{ name, duration_days, price, description, is_active }` | Validates fields, checks case-insensitive name uniqueness, inserts row into `membership_plans`, and records `audit_logs`. |
| `PUT` | `/api/v1/plans/:id` | `ADMIN`, `OWNER` | `{ name, duration_days, price, description, is_active }` | Updates plan details in an ACID transaction (`FOR UPDATE`). Existing `member_subscriptions` remain untouched due to snapshot columns. |
| `PATCH` | `/api/v1/plans/:id/status` | `ADMIN`, `OWNER` | `{ is_active: boolean }` | Soft-deactivates (`false`) or reactivates (`true`) a membership plan without deleting the record. |

---

## 5. PostgreSQL Relational DDL & Default Seed Specification (`002_membership_plans.sql`)

```sql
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

-- Case-insensitive unique index on plan name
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
```

---

## 6. Reusable Code Architecture (`backend/`, `frontend/`, `mobile/`)

1. **`computeBirVatBreakdown(price, durationDays)` (`utils/vatMath.js`):**
   * Shared across Backend API (`plan.service.js`), Web (`frontend/src/utils/vatMath.js`), and Ionic Mobile (`mobile/src/utils/vatMath.js`).
2. **Reusable First-Column `KebabMenu` Component (`components/common/KebabMenu.jsx`):**
   * Parameterized floating dropdown component placed at the trailing edge of the first column (`Name`) across `StaffManagementPage` (`/staff`), `MembershipPlansPage` (`/plans`), and `MembersPage` (`/members`).
3. **Reusable 540px `Drawer` & `DirtyGuardModal` (`components/common/Drawer.jsx`):**
   * Shared slide-in drawer shell reused by `StaffDrawer`, `PlanDrawer`, and `MemberDrawer`.
