# Rule 02: System Architecture, Stack, Reusability & Database Conventions

> **Mandatory Reference:** This rule defines the multi-client full-stack architecture (`backend/`, `frontend/`, `mobile/`), layered backend structure, **Mandatory Code Reusability Standards**, primary key strategy, and ACID transactional integrity patterns for the **Gym Membership Management System**.

---

## 1. Core Technology Stack (Shared Backend + Web App + Ionic Mobile App)
* **Backend API (`backend/`):** Node.js + Express.js RESTful API under `/api/v1` using PostgreSQL connection pooling (`pg.Pool`) and `nodemailer` for Email SMTP OTP delivery.
* **Database:** PostgreSQL 16 (containerized via `docker-compose.yml`).
* **Web Frontend (`frontend/`):** React 18 + Vite, Tailwind CSS (custom **Mad Max Gym** design tokens), flat 1.8px-stroke SVG vector icons (`SvgIcon`), tabular monospace typography (`tabular-nums`), and HTML5 camera / SVG QR utilities. Serves all 4 roles (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`) plus the external Public Member Registration flow (`/register`).
* **Mobile Application (`mobile/`):** **Ionic React (`@ionic/react` + Vite + Capacitor)** consuming the exact same `/api/v1` Express backend and PostgreSQL database, delivering **full feature parity for all 4 roles (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`)** with native/web camera QR scanning and mobile-optimized navigation.
* **Full-Stack Docker Containerization:** `docker-compose.yml` containerizes the database (`postgres`), backend API (`backend`), and web frontend (`web`) so the stack runs reproducibly.
* **Authentication & Security:** JWT (`jsonwebtoken`), `bcryptjs` password hashing (salt rounds $\ge 10$), hashed 6-digit Email SMTP OTP verification (`nodemailer`), and `express-rate-limit` on authentication/OTP endpoints.

---

## 2. Clean Layered Backend Architecture
Backend code must be strictly separated by responsibility:
```
Routes (/api/v1/*) ──► Middlewares (Auth, 4-Role RBAC, RateLimit, Error) ──► Controllers (HTTP I/O) ──► Services (ACID Business Logic + Notifications + SMTP) ──► Database (pg.Pool)
```
* **Controllers:** Thin HTTP handlers responsible strictly for extracting request parameters, invoking service methods, and returning standardized JSON envelopes.
* **Services:** Encapsulate domain logic, multi-step membership lifecycle calculations (self-registration, OTP verification, plan request `PENDING` $\to$ `ACTIVE` approval, renewal date-stacking, freeze/unfreeze extensions), two-way QR attendance validation, Owner in-app notification dispatching, pessimistic row locking, and `BEGIN ... COMMIT / ROLLBACK` database transactions.
* **Parameterized Queries:** Always use parameterized SQL (`$1`, `$2`, ...) to prevent SQL injection. Never concatenate raw user strings into SQL.
* **Standardized API Envelopes:**
  ```json
  // Success Envelope (Single or List with optional pagination)
  {
    "success": true,
    "data": { ... },
    "pagination": {
      "total": 120,
      "page": 1,
      "limit": 50,
      "totalPages": 3,
      "hasMore": true
    }
  }

  // Error Envelope
  {
    "success": false,
    "error": {
      "message": "Friendly humanized error explanation.",
      "code": "ERROR_CODE"
    }
  }
  ```

---

## 3. Mandatory Code Reusability & DRY Architecture Rule
All code across `backend/`, `frontend/`, and `mobile/` **MUST** be engineered for maximum reusability and zero duplication:
1. **Backend Shared Utilities & Services:**
   * Centralize input validators, pagination builders, 12% VAT-inclusive math, sequence generators, OTP generator/verifier (`otp.service.js`), email sender (`email.service.js`), and notification dispatcher (`notification.service.js`) into reusable modules invoked across services.
2. **Frontend & Ionic Mobile Shared Core Logic:**
   * Keep API service modules (`services/api.js` and domain API wrappers), authentication state (`AuthContext`), custom hooks (`useAuth`, `useNotifications`, `useDebounce`, `useQrScanner`), formatters (`formatCurrency`, `formatDate`, `getDaysRemaining`), and ISO/IEC 18004 SVG QR generator (`qrCode.js`) portable and identical between `frontend/src/` and `mobile/src/`.
3. **Reusable UI Primitives:**
   * Build parameterized, single-source UI primitives (`Drawer`, `Modal`, `SvgIcon`, `KebabMenu`, `StatusBadge`, `Skeleton`, `QrCodeSvg`, `QrCameraScanner`, `NotificationBell`) rather than hardcoding inline modals, badges, or table layouts inside page views.

---

## 4. Database & Schema Conventions (Crucial)

### 4.1. Primary Key Strategy
1. **Entity & Transactional Tables** (`users`, `members`, `membership_plans`, `member_subscriptions`, `attendance_logs`, `otp_verifications`, `notifications`, `audit_logs`) **MUST** use **UUID** primary keys:
   ```sql
   id UUID PRIMARY KEY DEFAULT gen_random_uuid()
   ```
2. **Reference / Lookup Tables** (`roles`, `genders`, `plan_types`, `membership_statuses`, `otp_purposes`, `notification_types`) **MUST** use **uppercase natural string codes** as their primary keys paired with a **user-friendly `description` column**:
   ```sql
   code VARCHAR(30) PRIMARY KEY,
   description VARCHAR(100) NOT NULL
   ```
   * **`code` for Business Logic, `description` for UI Display (`UD-016`):** The `code` (`'ADMIN'`, `'OWNER'`, `'STAFF'`, `'MEMBER'`) is used strictly for backend/frontend business logic and foreign keys (`role_code VARCHAR(30) NOT NULL REFERENCES roles(code)`), while the user-friendly `description` (`'Administrator'`, `'Gym Owner'`, `'Front Desk Staff'`, `'Gym Member'`) is what must always be rendered in UI dropdowns, badges, and tables. Never display raw uppercase database codes or developer labels like `(Semi-Access)` or `(Full Access)` to end users.

### 4.2. Migrations & Seeds
* Managed by numbered, idempotent SQL files in `backend/src/db/migrations/` (e.g., `001_initial_schema.sql`) and `backend/src/db/seed.js`.
* **Immutability Rule:** Never edit an already-applied migration file; always create a new numbered migration for schema changes.

### 4.3. Concurrency-Safe Sequential Identifiers
* Human-readable member identifiers (`MEM-YYYY-XXXX`) must use atomic PostgreSQL sequences (`nextval('member_code_seq')`) rather than `SELECT MAX(...)` string parsing to prevent race conditions (`23505` unique violation) under concurrent requests.

---

## 5. ACID Transactional Integrity & Membership Rules

All operations modifying member registrations, OTP verifications, subscription requests/activations, renewals, freezes/unfreezes, or QR attendance check-ins must execute inside a single PostgreSQL transaction (`BEGIN ... COMMIT` with automatic `ROLLBACK` on error):

1. **Historical Plan & Price Freezing:**
   * When a member requests, is enrolled in, or renews a membership plan, freeze `plan_name_snapshot`, `plan_price_at_purchase`, and `duration_days_snapshot` on `member_subscriptions`. Never rely on a live join to current `membership_plans.price` for historical subscription records.
2. **Pessimistic Locking for Subscription & Attendance State Transitions (`FOR UPDATE`):**
   * **Subscription Request / Activate / Renew / Freeze / Unfreeze / Cancel:** Lock the member and target subscription row (`SELECT ... FROM member_subscriptions WHERE id = $1 FOR UPDATE`) before transitioning `status_code` (`PENDING`, `ACTIVE`, `FROZEN`, `EXPIRED`, `CANCELLED`) or computing date extensions (`end_date`, `frozen_days`).
   * **Two-Way QR Attendance Check-In:** Whether Staff scans the Member's QR code or the Member scans the Static Gym Venue QR poster, lock the member's active subscription (`FOR UPDATE`), enforce the **5-Minute Duplicate Scan Cooldown**, verify `status_code = 'ACTIVE'` and `end_date >= CURRENT_DATE`, record the `attendance_logs` entry, and dispatch an Owner notification if configured or if entry is denied.
3. **Date-Stacked Renewals:**
   * Activating a renewal for a currently `ACTIVE` time-based subscription before its `end_date` stacks the new duration onto the existing `end_date` (`new_start_date = current_end_date + 1 day`), ensuring members never lose remaining prepaid days.
4. **Philippine BIR 12% VAT-Inclusive Standard:**
   * All membership plan prices (*Day Access, Week Access, Month Access, 90-Days Access*, and custom plans) are stored and displayed in Philippine Peso (`₱`) tax-inclusive:
     $$\text{VAT} = \text{Total} - \frac{\text{Total}}{1.12}$$
