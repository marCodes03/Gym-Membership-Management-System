# Rule 05: Module-Chunked Sprint Workflow & Documentation Sync

> **Mandatory Reference:** This document defines the **Module-Chunked Numbered Sprint Delivery Model (Phase 0 + Sprints 1 to 6)**, review gates, and the mandatory per-feature folder structure (`requirements.md`, `specs.md`, and `design/`) for the **Gym Membership Management System**.

---

## 1. Pre-Coding Inspection Checklist
Before writing or modifying code for any sprint or module, the agent must inspect:
1. **Rules Folder (`rules/01` to `05`):** Verify architectural, reusability, 4-role RBAC, SMTP OTP, and UI/UX compliance.
2. **Feature Folder (`docs/features/XX-.../`):** Review the module's `<XX-feature-name>-requirements.md`, `<XX-feature-name>-specs.md`, and `design/` prototype.
3. **User Decisions Log (`decisions.md`):** Respect all approved user requirement decisions (`UD-XXX`).
4. **Architecture Decisions Log (`decision.md`):** Follow all recorded technical ADRs (`ADR-XXX`).

---

## 2. Module-Chunked Numbered Sprint Delivery Rule

> **Mandatory Delivery Style (`UD-005`, `UD-011`):** The application **MUST** be delivered in **numbered Module Chunks organized into Sprints (`Sprint 1` through `Sprint 6`)**, preceded by the mandatory **Phase 0 Skills Gate** and **Foundation Setup**. After completing each numbered Sprint, the agent must verify end-to-end functionality and pause at a **Sprint Review Gate** for user inspection before advancing to the next Sprint.

```mermaid
flowchart TD
    P0["Phase 0: Mandatory Agent Skills Gate & Foundation Setup"] --> S1["Sprint 1 (Module 01): Auth, 4-Role RBAC, Public Member Registration & Email SMTP OTP"]
    S1 --> S2["Sprint 2 (Module 02): Dynamic Membership Plans Catalog (Day, Week, Month, 90-Days & Custom)"]
    S2 --> S3["Sprint 3 (Module 03): Member Directory, Dedicated Member Portal & Subscription Lifecycle"]
    S3 --> S4["Sprint 4 (Module 04): Two-Way QR Attendance (Staff Scans Member QR <-> Member Scans Static Gym QR)"]
    S4 --> S5["Sprint 5 (Module 05): Owner In-App Notification Center, Analytics Dashboard & Admin SMTP/System Settings"]
    S5 --> S6["Sprint 6 (Module 06): Ionic React Mobile App (mobile/) — Full 4-Role Parity & Camera QR Scanner"]
```

### Detailed Sprint & Module Roadmap

| Phase / Sprint | Module Folder (`docs/features/`) | Core Deliverables & Scope | Review Gate |
| :--- | :--- | :--- | :--- |
| **Phase 0 & Foundation** | [`docs/required-skills.md`](../docs/required-skills.md) | Confirm & install 9 required agent skills (`.agents/skills/` + global paths); initialize PostgreSQL 16 Docker container, Express.js API foundation, reusable React component library (`AppShell`, 540px `Drawer`, `Modal`, `SvgIcon`, `QrCodeSvg`), and base schema migrations/seeds. | **Gate 0: Skills & Foundation Verified** |
| **Sprint 1** | `01-auth-rbac-and-otp-registration` | **Auth, 4-Role RBAC & Email SMTP OTP:** Login (`/login`), External Public Member Self-Registration (`/register`) with 6-digit Email SMTP OTP verification, Forgot Password with 6-digit Email SMTP OTP reset, strict 4-role permission guards (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`), and User/Staff/Owner Management (`StaffDrawer`, `ResetPasswordModal`). | **Sprint 1 Review Gate** |
| **Sprint 2** | `02-dynamic-membership-plans` | **Dynamic Membership Plans Catalog:** Default seeded plans (**Day Access**, **Week Access**, **Month Access**, **90-Days Access**) plus unlimited custom plans (`PlanDrawer`), flexible duration (days) or session packs, 12% BIR VAT-inclusive PHP pricing, plan duplication, and safe activation/deactivation. | **Sprint 2 Review Gate** |
| **Sprint 3** | `03-members-portal-and-subscriptions` | **Member Directory, Dedicated Member Portal & Subscriptions:** Backoffice Member Directory (`Members.jsx`, `MemberDrawer`) + Dedicated `MEMBER` Landing Portal (`/member-portal`), Member Plan Requests (`PENDING` $\to$ Owner/Staff notification $\to$ `ACTIVE` approval), direct Staff/Owner enrollment, date-stacked renewals, and freeze/unfreeze date-extension math. | **Sprint 3 Review Gate** |
| **Sprint 4** | `04-two-way-qr-attendance` | **Two-Way QR Attendance System:** (1) Personal Member QR Pass (`MemberPassModal` + Member Portal QR) scanned by `STAFF`/`OWNER`/`ADMIN` upon entry; (2) Printable Static Gym Venue QR Poster (`GymVenueQrModal`) scanned by `MEMBER` via built-in camera scanner; ACID active-plan check, 5-minute duplicate scan cooldown, attendance history ledger, and denied-entry alerts. | **Sprint 4 Review Gate** |
| **Sprint 5** | `05-owner-notifications-dashboard-and-settings` | **Owner In-App Notifications, Analytics & Settings:** Real-time/polled Owner In-App Notification Center (`NotificationBell` + 540px `NotificationDrawer` + dashboard feed covering New Registrations/Plan Requests, Expiring/Expired Plans, Attendance Alerts, and Staff Actions Audit), Membership Analytics Dashboard (KPIs, plan distribution, expiring alerts with 1-click renewal), Gym Profile & Venue QR Settings, and Admin System Audit Logs. | **Sprint 5 Review Gate** |
| **Sprint 6** | `06-ionic-mobile-app` | **Ionic React Mobile App (`mobile/`) & E2E Runbook:** Full 4-role parity (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`) built with `@ionic/react` + Capacitor inside `mobile/`, reusing core API services/hooks/QR utilities from `frontend/`, native/web camera QR scanning, full documentation sync, and `HOW_TO_RUN.md`. | **Sprint 6 Final Gate** |

---

## 3. Mandatory Per-Feature Folder Structure (`docs/features/<XX-feature-name>/`)

Per `UD-013`, every feature module under `docs/features/<XX-feature-name>/` **MUST** contain three standard deliverables:

```
docs/features/<XX-feature-name>/
├── <XX-feature-name>-requirements.md     # Functional requirements, 4-role permissions, User Stories, Field Validations, ACs, Toasts, Error States & Warnings
├── <XX-feature-name>-specs.md            # Technical specifications, Mermaid ER & Flowchart diagrams, PostgreSQL DDL, REST API Contracts & Reusable Components
└── design/                               # Interactive HTML prototype of all pages, drawers, modals, toasts, error states, and warnings for this module
    └── prototype.html
```

1. **`<XX-feature-name>-requirements.md`:**
   * Module Overview & 4-Role Permission Matrix (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`).
   * Features & Capabilities Breakdown.
   * Structured User Stories (`US-XXX-01`, `US-XXX-02`, ...) where every user story explicitly documents:
     * **Actor / Role & Goal**
     * **Pages, Drawers & Modals Involved**
     * **Field Validation Rules Table** (Field, Type, Constraints, Exact Humanized Validation Error Message)
     * **UI States Matrix** (Success Toasts, Warning States/Banners, Error States, Confirmation/Guard Modals)
     * **Behavioral Acceptance Criteria** (`AC-01.1`, `AC-01.2`, ...)
2. **`<XX-feature-name>-specs.md`:**
   * Database Schema Architecture (Mermaid `erDiagram` + idempotent PostgreSQL `CREATE TABLE` and `CREATE INDEX` DDL showing `UUID` entity PKs vs. natural `code` lookup PKs).
   * Transaction & Workflow Architecture (Mermaid `flowchart TD` / `sequenceDiagram`).
   * REST API Endpoint Specifications (`Method`, `Path`, `Allowed Roles`, `Rate Limit`, `Request Payload`, `Success & Error JSON Envelopes`).
   * Reusable Web (`frontend/`) & Ionic Mobile (`mobile/`) Component & Hook Architecture.
3. **`design/` (`prototype.html`):**
   * Self-contained interactive HTML/CSS/JS prototype adhering to [`brand.md`](../brand.md) (**Mad Max Gym** Tactile Metallic & Royal Blue Soft UI) demonstrating all pages, 540px slide-in drawers, modals, toasts, inline field error states, and warnings for that module.
