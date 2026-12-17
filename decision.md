# Project Architectural & Design Decisions Log (`decision.md`)

This document maintains an immutable audit trail of architectural, technical, and engineering decisions (ADRs) made for the **Gym Membership Management System**.

> *Note: For user-driven requirement, feature, and UX scope decisions (`UD-XXX`), refer to [`decisions.md`](./decisions.md).*

---

## Decision Records Index

| ID | Title | Date | Status | Area |
| :--- | :--- | :--- | :--- | :--- |
| **ADR-001** | Modular Rule Architecture (`rules/01`–`05`) Referenced by Root Agent Guides | 2026-11-21 | Accepted | Project Governance |
| **ADR-002** | Hybrid Primary Key Strategy (`UUID` for Entities vs. Natural `code` for Lookup Tables) | 2026-11-21 | Accepted | Database Architecture |
| **ADR-003** | Layered Backend Service Architecture & ACID Pessimistic Locking (`FOR UPDATE`) | 2026-11-21 | Accepted | Backend & Concurrency |
| **ADR-004** | Concurrency-Safe PostgreSQL Sequences for Member Identifiers (`MEM-YYYY-XXXX`) | 2026-11-21 | Accepted | Database & Concurrency |
| **ADR-005** | Philippine BIR 12% VAT-Inclusive Pricing & Historical Plan Snapshot Freezing | 2026-11-21 | Accepted | Financial & Subscription Logic |
| **ADR-006** | 540px Slide-In CRUD Drawers with Dirty-State Guard & Zero-Dependency Flat SVG Icons | 2026-11-21 | Accepted | Frontend UI/UX Architecture |
| **ADR-007** | Unified REST Backend (`Express + PostgreSQL 16`) Serving Both React Web (`frontend/`) and Ionic React Mobile (`mobile/`) | 2026-11-21 | Accepted | Multi-Platform Architecture |
| **ADR-008** | Cross-Platform Code Reusability Architecture (Shared Services, Hooks, Validators & QR Engine) | 2026-11-21 | Accepted | Software Engineering & DRY |
| **ADR-009** | Hashed 6-Digit Email SMTP OTP Engine (`nodemailer`) with Brute-Force Guard & Dev Preview Fallback | 2026-11-21 | Accepted | Authentication & Security |
| **ADR-010** | Two-Way QR Attendance Verification Protocol (Member QR $\leftrightarrow$ Static Gym Venue QR with 5-Min Cooldown) | 2026-11-21 | Accepted | Attendance & Concurrency |

---

## Detailed Architectural Decision Records (ADRs)

### ADR-001: Modular Rule Architecture (`rules/01`–`05`) Referenced by Root Agent Guides
* **Status**: Accepted (2026-11-21)
* **Context**: Centralizing operational, architectural, security, UI/UX, and workflow rules into modular files inside `rules/` prevents documentation drift while allowing root agent files (`GEMINI.md`, `CLAUDE.md`, `AGENTS.md`) to serve as concise entry points.
* **Decision**: Store canonical rules in `rules/01-operating-rules.md` through `rules/05-workflow-and-docs-sync.md` and reference them directly from `GEMINI.md`, `CLAUDE.md`, and `AGENTS.md`.

### ADR-002: Hybrid Primary Key Strategy (`UUID` for Entities vs. Natural `code` for Lookup Tables)
* **Status**: Accepted (2026-11-21)
* **Context**: Domain and transactional entities need globally unique keys, while reference tables benefit from readable foreign key codes that eliminate unnecessary joins in queries and payloads.
* **Decision**: Use `UUID` (`gen_random_uuid()`) for all entity and transactional tables (`users`, `members`, `membership_plans`, `member_subscriptions`, `attendance_logs`, `otp_verifications`, `notifications`, `audit_logs`) and `VARCHAR(30) PRIMARY KEY` natural codes for reference tables (`roles`, `genders`, `plan_types`, `membership_statuses`, `otp_purposes`, `notification_types`).

### ADR-003: Layered Backend Service Architecture & ACID Pessimistic Locking (`FOR UPDATE`)
* **Status**: Accepted (2026-11-21)
* **Context**: Multi-step membership lifecycle operations (verifying registration OTPs, approving a `PENDING` plan request, date-stacking an early renewal, freezing/unfreezing a subscription, or logging a two-way QR attendance scan) must never leave partial state or allow race conditions.
* **Decision**: Enforce a strict `Routes -> Middlewares -> Controllers -> Services -> Database` layering where `Services` manage `BEGIN ... COMMIT / ROLLBACK` transactions and acquire `FOR UPDATE` row locks on member subscriptions.

### ADR-004: Concurrency-Safe PostgreSQL Sequences for Member Identifiers (`MEM-YYYY-XXXX`)
* **Status**: Accepted (2026-11-21)
* **Context**: String-parsed `SELECT MAX(...)` identifier generation causes `23505` duplicate key collisions under concurrent requests.
* **Decision**: Use native PostgreSQL sequences (`member_code_seq`) via `nextval()` to generate `MEM-YYYY-XXXX` identifiers atomically.

### ADR-005: Philippine BIR 12% VAT-Inclusive Pricing & Historical Plan Snapshot Freezing
* **Status**: Accepted (2026-11-21)
* **Context**: Membership plan prices in the Philippines are VAT-inclusive, and future edits to a plan's price or name must never alter existing or historical subscription records.
* **Decision**: Compute VAT backwards from the plan price ($\text{VAT} = \text{Total} - \text{Total} / 1.12$) and freeze `plan_name_snapshot`, `plan_price_at_purchase`, and `duration_days_snapshot` on `member_subscriptions` at enrollment/renewal time.

### ADR-006: 540px Slide-In CRUD Drawers with Dirty-State Guard & Zero-Dependency Flat SVG Icons
* **Status**: Accepted (2026-11-21)
* **Context**: Standardized 540px slide-in drawers with purpose subtitles, unsaved-changes confirmation modals (`DirtyGuardModal`), in-column Kebab menus (`⋮`), shimmer skeleton loaders, and zero-dependency 1.8px-stroke flat SVG icons (`SvgIcon`) deliver optimal touch ergonomics and visual consistency.
* **Decision**: Adopt these exact component standards in [`rules/04-ui-ux-standards.md`](./rules/04-ui-ux-standards.md).

### ADR-007: Unified REST Backend (`Express + PostgreSQL 16`) Serving Both React Web (`frontend/`) and Ionic React Mobile (`mobile/`)
* **Status**: Accepted (2026-11-21)
* **Context**: The system requires both a Web Application (`frontend/`) and a Mobile Application (`mobile/`) supporting all 4 roles (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`) against a single source of truth.
* **Decision**: Expose a stateless, Bearer-JWT authenticated REST JSON API (`/api/v1/*`) in `backend/` backed by PostgreSQL 16, consumed identically by React 18 Vite (`frontend/`) and Ionic React + Capacitor (`mobile/`).

### ADR-008: Cross-Platform Code Reusability Architecture (Shared Services, Hooks, Validators & QR Engine)
* **Status**: Accepted (2026-11-21)
* **Context**: Choosing Ionic React (`@ionic/react`) alongside React 18 Web (`frontend/`) enables both client platforms to share JavaScript/React domain logic without duplication.
* **Decision**: Engineer all API clients (`services/`), state contexts (`AuthContext`, `NotificationContext`), custom hooks (`useAuth`, `useNotifications`, `useDebounce`, `useQrScanner`), formatters, and the ISO/IEC 18004 SVG QR code generator (`qrCode.js`) as portable, reusable modules shared between `frontend/src/` and `mobile/src/`.

### ADR-009: Hashed 6-Digit Email SMTP OTP Engine (`nodemailer`) with Brute-Force Guard & Dev Preview Fallback
* **Status**: Accepted (2026-11-21)
* **Context**: Public Member Registration (`/register`) and Forgot Password (`/forgot-password`) require 6-digit Email OTP verification via SMTP, while protecting against brute-force guessing and preventing local development deadlocks when external SMTP credentials are not yet configured.
* **Decision**: Store `bcryptjs`-hashed 6-digit OTPs in `otp_verifications` with a 10-minute TTL, 60-second resend cooldown, and 5-attempt lockout; dispatch emails via `nodemailer` using `.env` / Admin System Settings, and provide a development-only console + `dev_otp_preview` fallback when `SMTP_HOST` is unconfigured in dev mode.

### ADR-010: Two-Way QR Attendance Verification Protocol (Member QR $\leftrightarrow$ Static Gym Venue QR with 5-Min Cooldown)
* **Status**: Accepted (2026-11-21)
* **Context**: Attendance can be recorded either when Staff scans an arriving Member's personal QR code (`MEM-YYYY-XXXX`) or when a Member scans the establishment's printed Static Gym Venue QR poster (`GYM-VENUE-QR-<token>`).
* **Decision**: Route both scan directions through a unified ACID `qrAttendance.service.js` transaction that locks the member's subscription (`FOR UPDATE`), checks for an existing `GRANTED` check-in within the last 5 minutes (duplicate cooldown guard), validates `status_code = 'ACTIVE'` and `end_date >= CURRENT_DATE`, records the `attendance_logs` row (including `scan_direction` = `'STAFF_SCANNED_MEMBER'` or `'MEMBER_SCANNED_GYM'`), and emits an Owner in-app notification.
