# Project Requirements & Feature Decisions Log (`decisions.md`)

This document is the official, persistent record of **User-Driven Decisions** regarding system requirements, scope, features, UX/UI patterns, and business rules for the **Gym Membership Management System**.

> **Antigravity Operating Rule ([`rules/01-operating-rules.md`](./rules/01-operating-rules.md)):**
> Because this project is a **System Project**, the agent and engineers **MUST** continuously maintain this `decisions.md` log. Every time the user specifies, clarifies, or approves a requirement, feature, design choice, or behavioral rule, it must be recorded here with its context, user decision, rationale, and implementation status.
>
> *Note: For technical and architecture-level engineering decisions (ADRs), refer to [`decision.md`](./decision.md).*

---

## Decision Records Index

| Decision ID | Date | Area | Title | Status |
| :--- | :--- | :--- | :--- | :--- |
| [**UD-001**](#ud-001-project-framework-rules-structure-and-empty-docsfeatures-initialization) | 2026-11-21 | Project Framework & Governance | Project Framework, Modular Rules (`rules/`), AI Guides (`CLAUDE.md`, `GEMINI.md`, `AGENTS.md`), and Empty `docs/features/` Initialization | Approved & Implemented |
| [**UD-002**](#ud-002-membership-focused-system-scope) | 2026-11-21 | System Scope & Modules | Membership-Focused System Scope (Membership Lifecycle, Auth/RBAC, Two-Way QR Attendance & Analytics) | Approved & Superseded/Expanded by UD-005–UD-011 |
| [**UD-003**](#ud-003-retain-mad-max-gym-brand-identity-brandmd-and-docsassets) | 2026-11-21 | Brand Identity & UI Tokens | Retain **Mad Max Gym** Brand Identity (`brand.md` and `docs/assets/` SVG Logos) Adapted for Gym Membership Management System | Approved & Implemented |
| [**UD-004**](#ud-004-fresh-decision-logs-decisionsmd--decisionmd-tailored-to-gym-membership-management-system) | 2026-11-21 | Project Governance | Initialize Clean Decision Logs (`decisions.md` & `decision.md`) Tailored to Gym Membership Management System | Approved & Implemented |
| [**UD-005**](#ud-005-4-role-hierarchy-admin-owner-staff-member-with-strict-separation-of-abilities) | 2026-11-21 | Authentication & RBAC | 4-Role Hierarchy (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`) with Strict Separation of Abilities & Dedicated Member Landing Page | Approved & Codified |
| [**UD-006**](#ud-006-public-member-self-registration-plan-request-to-activation-flow--email-smtp-otp) | 2026-11-21 | Registration, OTP & Subscriptions | Public Member Self-Registration (`/register`), Email SMTP 6-Digit OTP (Registration & Forgot Password), and Pending Plan Request Flow | Approved & Codified |
| [**UD-007**](#ud-007-two-way-qr-attendance-member-qr-scanned-by-staff--static-gym-venue-qr-scanned-by-member) | 2026-11-21 | QR Attendance Tracking | Two-Way QR Attendance: Member QR Scanned Upon Entry $\leftrightarrow$ Member Scans Printable Static Gym Venue QR Poster | Approved & Codified |
| [**UD-008**](#ud-008-dynamic-membership-plans-day-week-month-90-days--unlimited-custom-plans) | 2026-11-21 | Membership Plans | Dynamic Membership Plans (*Day Access, Week Access, Month Access, 90-Days Access*, plus Unlimited Custom Plans) | Approved & Codified |
| [**UD-009**](#ud-009-owner-in-app-notification-center-4-trigger-categories) | 2026-11-21 | Notifications & Oversight | Owner In-App Notification Center (New Registrations/Plan Requests, Expiring/Expired Plans, Attendance Alerts, and Staff Actions Audit) | Approved & Codified |
| [**UD-010**](#ud-010-shared-backend--web-app-frontend--ionic-react-mobile-app-mobile-with-full-4-role-parity) | 2026-11-21 | Multi-Platform Stack | Shared Express/PostgreSQL Backend Serving React Web (`frontend/`) and Ionic React Mobile (`mobile/`) with Full 4-Role Parity | Approved & Codified |
| [**UD-011**](#ud-011-mandatory-code-reusability-rule--6-sprint-module-chunked-delivery-style) | 2026-11-21 | Engineering Rules & Workflow | Mandatory Code Reusability Rule & 6-Sprint Module-Chunked Delivery Style in `rules/` | Approved & Codified |
| [**UD-012**](#ud-012-author-feature-prds-in-docsfeatures-one-by-one) | 2026-11-21 | Feature Planning Workflow | Keep `docs/features/` Empty and Author Feature Specifications One by One | Approved & Enforced |
| [**UD-013**](#ud-013-per-feature-folder-structure-requirementsmd-specsmd-and-design-prototype) | 2026-11-22 | Feature Folder Structure | Per-Feature Folder Convention (`<feature>-requirements.md`, `<feature>-specs.md`, and `design/` Prototype of Pages, Modals, Toasts, Errors & Warnings) | Approved & Codified |
| [**UD-014**](#ud-014-feature-01-structured-name-fields-dedicated-forgot-password-page--transactional-otp-email-template) | 2026-11-22 | Feature 01 (`Auth, RBAC & OTP`) | Split Name into `first_name` (Req), `middle_name` (Opt), `last_name` (Req); Make Forgot Password a Dedicated Page (`/forgot-password`); Codify Transactional OTP Email Templates in ACs & Prototype | Approved & Implemented |
| [**UD-015**](#ud-015-table-kebab-action-menu-placed-after-first-column-name-with-dropdown-menu) | 2026-11-22 | UI/UX & Table Ergonomics | Place Kebab Action Button (`⋮`) at the Right Edge of the First Column (`Name`) with Floating Action Dropdown & Label Column Header `Name` | Approved & Implemented |
| [**UD-016**](#ud-016-humanized-error-messages-reference-table-description-display-new-password-policy-resetpasswordmodal-eye-toggle--clean-sidebar-menu) | 2026-11-22 | UI/UX, Auth & Database Standards | Remove HTTP Codes from Error Messages; Use Reference Table `description` for Display & `code` for Logic; Enforce 8-Char + Upper + Lower + Special Char Password Policy; Add Eye Toggle & Error Triggers to `ResetPasswordModal`; Make Sidebar Menu Labels User-Friendly | Approved & Implemented |
| [**UD-017**](#ud-017-feature-02-pure-duration-based-access-plans--product-backlog-backlogmd-for-visit-packs) | 2026-11-22 | Feature 02 (`Membership Plans`) & Backlog | Scope Feature 02 to Pure Duration-Based Access Plans (in Days) and Bank Visit/Session Packs into `backlog.md` (`BL-001`) | Approved & Codified |
| [**UD-018**](#ud-018-feature-02-02-dynamic-membership-plans-requirements-specs--interactive-design-prototype-approved) | 2026-11-22 | Feature 02 (`Membership Plans`) | Approve 4 User Stories (`US-PLAN-01` to `US-PLAN-04`) and Deliver Requirements, Specs & Interactive Design Prototype for `02-dynamic-membership-plans` | Approved & Implemented |
| [**UD-019**](#ud-019-feature-03-walk-in-optional-portal-account--reference-table-dropdown-for-freeze-reasons) | 2026-11-22 | Feature 03 (`Members, Portal & Subscriptions`) | Walk-In Registration with Optional Email/Portal Login Creation & Reference Table (`freeze_reasons`) Dropdown for Subscription Freezes | Approved & Codified |
| [**UD-020**](#ud-020-feature-03-03-members-portal-and-subscriptions-requirements-specs--interactive-design-prototype-approved) | 2026-11-22 | Feature 03 (`Members, Portal & Subscriptions`) | Approve 6 User Stories (`US-MEM-01` to `US-MEM-06`) and Deliver Requirements, Specs & Interactive Design Prototype for `03-members-portal-and-subscriptions` | Approved & Implemented |
| [**UD-021**](#ud-021-feature-03-mandatory-review--confirm-step-upon-add-member-before-activating) | 2026-11-22 | Feature 03 (`Members, Portal & Subscriptions`) | Add a Review & Confirmation Step Upon Adding a Member Before Activating and Confirming | Approved & Implemented |
| [**UD-022**](#ud-022-feature-04-04-two-way-qr-attendance-staff-lookup-fallback-venue-qr-regeneration--5-user-stories-approved) | 2026-11-22 | Feature 04 (`Two-Way QR Attendance`) | Approve 5 User Stories (`US-ATT-01` to `US-ATT-05`), Staff Manual Lookup Fallback & Owner/Admin Static Gym Venue QR Regeneration for `04-two-way-qr-attendance` | Approved & Implemented |
| [**UD-023**](#ud-023-feature-05-05-owner-notifications-dashboard-and-settings-approved) | 2026-11-22 | Feature 05 (`Notifications, Dashboard & Settings`) | Approve 5 User Stories (`US-DASH-01` to `US-DASH-05`), Global 540px `NotificationDrawer` + Dashboard Feed, and Settings | Approved & Updated by UD-024 |
| [**UD-024**](#ud-024-never-expose-email-smtp-server-configuration-in-ui-or-api--keep-strictly-in-server-side-env) | 2026-11-22 | Security & Feature 05 (`Settings`) | Do Not Expose Email SMTP Server Configuration in the Frontend UI or REST API (Keep Strictly in Server-Side `.env`) | Approved & Implemented |
| [**UD-025**](#ud-025-feature-06-06-ionic-mobile-app-role-adaptive-tabs-action-sheets--5-user-stories-approved) | 2026-11-22 | Feature 06 (`Ionic React Mobile App`) | Approve 5 User Stories (`US-MOB-01` to `US-MOB-05`), Role-Adaptive Bottom Tabs & Mobile Action Sheets / Slide-Up Modals for `06-ionic-mobile-app` | Approved & Implemented |
| [**UD-026**](#ud-026-phase-0-mandatory-agent-skills-installation--verification-gate-completed) | 2026-11-22 | Phase 0 Skills Gate | Install & Verify All 9 Official Agent Skills in `.agents/skills/` (Gitignored) and Global Antigravity Paths Before Environment Setup | Approved & Implemented |

---

## Detailed Decision Entries

### UD-001: Project Framework, Modular Rules (`rules/`), AI Guides (`CLAUDE.md`, `GEMINI.md`, `AGENTS.md`), and Empty `docs/features/` Initialization
* **Date**: 2026-11-21
* **Area**: Project Framework & Governance
* **Context**: The user requested redoing the Gym Management System inside `C:\Users\ETI\source\repos\Gym Membership Management System` with a strict focus on the membership aspect, copying the modular rules, folder structure, `CLAUDE.md`, `GEMINI.md`, `AGENTS.md`, `docs/required-skills.md`, and general markdown files first.
* **User Requirement**: Copy and adapt the framework and rules first (`rules/01`–`05`, `CLAUDE.md`, `GEMINI.md`, `AGENTS.md`, `docs/required-skills.md`, `.gitignore`, `brand.md`, `decisions.md`, `decision.md`), while keeping `docs/features/` empty until the membership feature specifications are finalized.
* **Status**: Approved & Implemented.

---

### UD-002: Membership-Focused System Scope
* **Date**: 2026-11-21
* **Area**: System Scope & Modules
* **Context**: Initial selection of core membership lifecycle, auth/RBAC, and analytics dashboard. Expanded in `UD-005` through `UD-011` with 4 roles, Email SMTP OTP, Two-Way QR Attendance, Owner In-App Notifications, and Ionic React Mobile parity.
* **Status**: Approved & Expanded by `UD-005`–`UD-011`.

---

### UD-003: Retain Mad Max Gym Brand Identity (`brand.md` and `docs/assets/` SVG Logos) Adapted for Gym Membership Management System
* **Date**: 2026-11-21
* **Area**: Brand Identity & UI Tokens
* **User Requirement**: Keep and copy the **Mad Max Gym** brand identity ([`brand.md`](./brand.md) and [`docs/assets/`](./docs/assets/) vector logos) adapted for the **Gym Membership Management System**.
* **Status**: Approved & Implemented.

---

### UD-004: Initialize Clean Decision Logs (`decisions.md` & `decision.md`) Tailored to Gym Membership Management System
* **Date**: 2026-11-21
* **Area**: Project Governance
* **User Requirement**: Start fresh logs for this project in [`decisions.md`](./decisions.md) and [`decision.md`](./decision.md).
* **Status**: Approved & Implemented.

---

### UD-005: 4-Role Hierarchy (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`) with Strict Separation of Abilities & Dedicated Member Landing Page
* **Date**: 2026-11-21
* **Area**: Authentication & RBAC
* **Context**: Clarified the exact permission separation across the 4 requested roles (`Admin`, `Owner`, `Staff`, `Member`).
* **User Requirement**:
  1. **`ADMIN` (Full System/IT Control):** Manages `OWNER`, `STAFF`, and `MEMBER` accounts, configures Email SMTP & System Settings, views System Audit Logs, and has full access across all modules.
  2. **`OWNER` (Almost Full Business Control):** Manages Membership Plans, `STAFF` accounts, `MEMBER` profiles/subscriptions, Two-Way QR Attendance, and Analytics Dashboard, and receives **Owner In-App Notifications**, but cannot alter `ADMIN` accounts or low-level Admin/SMTP system config.
  3. **`STAFF` (Semi-Access / Front Desk):** Registers walk-in members, approves/activates pending plan requests, enrolls/renews/freezes/unfreezes subscriptions, scans Member QR codes, and prints/views the Static Gym Venue QR poster. Cannot edit plans, delete records, or manage Staff/Owner/Admin accounts.
  4. **`MEMBER` (External Registration & Dedicated Member Portal):** Self-registers outside the system (`/register`), verifies email via 6-digit SMTP OTP, lands on a dedicated **Member Portal** (Web & Mobile) displaying their personal **Member QR Code**, a **Scan Gym QR** camera scanner, active subscription countdown, and plan request catalog.
* **Status**: Approved & Codified in [`rules/03-auth-and-security.md`](./rules/03-auth-and-security.md).

---

### UD-006: Public Member Self-Registration (`/register`), Email SMTP 6-Digit OTP (Registration & Forgot Password), and Pending Plan Request Flow
* **Date**: 2026-11-21
* **Area**: Registration, OTP & Subscriptions
* **Context**: Clarified how external member registration, Email SMTP OTP verification, and plan activation work end-to-end.
* **User Requirement**:
  * Both **Public Member Registration** and **Forgot Password** require 6-digit Email OTP verification sent via `nodemailer` SMTP (configured via `.env` + Admin SMTP Settings UI, 10-minute expiry, 60-second resend cooldown, max 5 attempts, with a safe dev-console/API preview fallback when external SMTP is unconfigured).
  * After verifying their OTP, a Member can select/request a membership plan in Web or Mobile (creating a `PENDING` subscription request + triggering an Owner/Staff In-App Notification), and Staff/Owner activates it upon payment at the gym. Staff/Owner can also directly enroll or renew any member.
* **Status**: Approved & Codified in [`rules/02-architecture-and-db.md`](./rules/02-architecture-and-db.md) and [`rules/03-auth-and-security.md`](./rules/03-auth-and-security.md).

---

### UD-007: Two-Way QR Attendance: Member QR Scanned Upon Entry $\leftrightarrow$ Member Scans Printable Static Gym Venue QR Poster
* **Date**: 2026-11-21
* **Area**: QR Attendance Tracking
* **Context**: Clarified how the two-way QR attendance scanning works and how the Gym QR is displayed.
* **User Requirement**:
  1. **Gym Scans Member:** Each member has a generated Member QR Code (`MEM-YYYY-XXXX`) scanned by Staff/Owner/Admin upon entering the establishment.
  2. **Member Scans Gym:** The establishment has a **Simple Static Gym Venue QR Code** (printable poster) that members scan with their phone camera (Web or Ionic Mobile) to take attendance, validated against an `ACTIVE` subscription and guarded by a 5-minute duplicate scan cooldown.
* **Status**: Approved & Codified in [`rules/02-architecture-and-db.md`](./rules/02-architecture-and-db.md) and [`rules/04-ui-ux-standards.md`](./rules/04-ui-ux-standards.md).

---

### UD-008: Dynamic Membership Plans (*Day Access, Week Access, Month Access, 90-Days Access*, plus Unlimited Custom Plans)
* **Date**: 2026-11-21
* **Area**: Membership Plans
* **Context**: The user specified initial membership tiers while requiring that plans are not hardcoded or limited.
* **User Requirement**: Seed the system with **Day Access** (1 Day), **Week Access** (7 Days), **Month Access** (30 Days), and **90-Days Access** (90 Days), while allowing `OWNER` and `ADMIN` to dynamically add, edit, duplicate, and activate/deactivate any number of additional custom plans.
* **Status**: Approved & Codified in [`rules/05-workflow-and-docs-sync.md`](./rules/05-workflow-and-docs-sync.md).

---

### UD-009: Owner In-App Notification Center (4 Trigger Categories)
* **Date**: 2026-11-21
* **Area**: Notifications & Oversight
* **Context**: Clarified which events trigger in-app notifications for the `OWNER`.
* **User Requirement**: Include all 4 notification categories in the Owner's In-App Notification Center:
  1. **New Member Registrations & Pending Plan Requests** (when a member self-registers or requests a plan).
  2. **Expiring Soon ($\le 3$ days left) & Expired Subscriptions**.
  3. **Attendance Alerts** (when a member scans the Gym QR or is denied entry due to an expired/frozen plan).
  4. **Staff Actions Audit** (when Staff activates, freezes, unfreezes, or cancels a membership).
* **Status**: Approved & Codified in [`rules/04-ui-ux-standards.md`](./rules/04-ui-ux-standards.md).

---

### UD-010: Shared Express/PostgreSQL Backend Serving React Web (`frontend/`) and Ionic React Mobile (`mobile/`) with Full 4-Role Parity
* **Date**: 2026-11-21
* **Area**: Multi-Platform Stack
* **Context**: Clarified the mobile framework for the `mobile/` folder and how features are split between Web and Mobile.
* **User Requirement**:
  * Use **React 18 + Express.js + PostgreSQL 16** as the core stack.
  * Add a `mobile/` folder powered by **Ionic React (`@ionic/react` + Vite + Capacitor)** with **full feature parity across all 4 roles (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`)** identical to the Web App (`frontend/`), sharing the exact same backend and database.
* **Status**: Approved & Implemented (`mobile/` folder created; codified in [`rules/02-architecture-and-db.md`](./rules/02-architecture-and-db.md)).

---

### UD-011: Mandatory Code Reusability Rule & 6-Sprint Module-Chunked Delivery Style in `rules/`
* **Date**: 2026-11-21
* **Area**: Engineering Rules & Workflow
* **Context**: The user requested codifying two explicit engineering rules: (1) make code reusable, and (2) deliver the app per module chunks numbered into sprints.
* **User Requirement**:
  1. **Mandatory Code Reusability ([`rules/02-architecture-and-db.md`](./rules/02-architecture-and-db.md)):** Share services, hooks, validators, formatters, QR generators/scanners, and parameterized UI primitives across screens and between `frontend/` and `mobile/`.
  2. **6 Numbered Sprints ([`rules/05-workflow-and-docs-sync.md`](./rules/05-workflow-and-docs-sync.md)):**
     * **Sprint 1:** Auth, 4-Role RBAC & Email SMTP OTP (Registration + Forgot Password)
     * **Sprint 2:** Dynamic Membership Plans Catalog (*Day, Week, Month, 90-Days & Custom*)
     * **Sprint 3:** Member Directory, Dedicated Member Portal & Subscription Requests/Lifecycle
     * **Sprint 4:** Two-Way QR Attendance (Staff Scans Member QR $\leftrightarrow$ Member Scans Static Gym Venue QR)
     * **Sprint 5:** Owner In-App Notification Center, Analytics Dashboard & Admin SMTP/System Settings
     * **Sprint 6:** Ionic React Mobile App (`mobile/`) Full 4-Role Parity
* **Status**: Approved & Codified.

---

### UD-012: Keep `docs/features/` Empty and Author Feature Specifications One by One
* **Date**: 2026-11-21
* **Area**: Feature Planning Workflow
* **Context**: The user instructed not to batch-generate feature markdown files in `docs/features/`, preferring to author and review each feature specification one by one.
* **User Requirement**: Do not pre-create feature `.md` files in `docs/features/`; author them one by one with the user.
* **Status**: Approved & Enforced (`docs/features/` verified empty).

---

### UD-013: Per-Feature Folder Convention (`<feature>-requirements.md`, `<feature>-specs.md`, and `design/` Prototype of Pages, Modals, Toasts, Errors & Warnings)
* **Date**: 2026-11-22
* **Area**: Feature Folder Structure
* **Context**: The user specified that each feature folder (starting with `docs/features/01-auth-rbac-and-otp-registration/`) must contain three distinct items: `<feature>-requirements.md`, `<feature>-specs.md`, and a `design/` subfolder containing the prototype design of all pages, modals, toasts, error states, and warnings for that module.
* **User Requirement**: Structure every feature folder under `docs/features/<XX-feature-name>/` with:
  1. `<XX-feature-name>-requirements.md`
  2. `<XX-feature-name>-specs.md`
  3. `design/` (interactive prototype showcasing all pages, drawers, modals, toasts, error states, and warnings).
* **Status**: Approved & Codified in [`rules/05-workflow-and-docs-sync.md`](./rules/05-workflow-and-docs-sync.md).

---

### UD-014: Split Name into `first_name` (Required), `middle_name` (Optional), `last_name` (Required); Make Forgot Password a Dedicated Page (`/forgot-password`); Codify Transactional OTP Email Templates in ACs & Prototype
* **Date**: 2026-11-22
* **Area**: Feature 01 (`01-auth-rbac-and-otp-registration`)
* **Context**: Reviewing the 6 User Stories for `01-auth-rbac-and-otp-registration`, the user specified three refinements and attached a reference transactional OTP email screenshot (`FinTrack - Password Reset Verification Code`).
* **User Requirement**:
  1. **Structured Name Fields Everywhere (`US-AUTH-02` & `US-AUTH-05`):** Replace single `name` inputs and columns with `first_name` (**Required**, 2–50 chars), `middle_name` (**Optional**, max 50 chars), and `last_name` (**Required**, 2–50 chars) across Member Registration (`/register`), Backoffice Account Management (`StaffDrawer`), and PostgreSQL tables (`users`, `members`).
  2. **Dedicated Forgot Password Page (`US-AUTH-03`):** Implement Forgot Password as a dedicated standalone page (`/forgot-password` — `ForgotPasswordPage`) rather than a modal.
  3. **Transactional HTML OTP Email Specification in Acceptance Criteria & Design Prototype (`US-AUTH-02` & `US-AUTH-03`):** Explicitly specify the exact Email Subject, Sender, Greeting, Body Copy, Spaced 6-Digit OTP Box (`6 3 2 1 7 8` inside a rounded dashed-border container), Expiration Warning, and Footer (`Mad Max Gym Transactional Mailer`) in the Acceptance Criteria, Technical Specs, and interactive `design/prototype.html`.
* **Status**: Approved & Implemented in `docs/features/01-auth-rbac-and-otp-registration/`.

---

### UD-015: Place Kebab Action Button (`⋮`) at the Right Edge of the First Column (`Name`) with Floating Action Dropdown & Label Column Header `Name`
* **Date**: 2026-11-22
* **Area**: UI/UX & Table Ergonomics
* **Context**: Reviewing the Team & RBAC table in Feature 01's prototype, the user marked the right side of the first column (`Name`) and specified that the Kebab action icon (`⋮`) should be positioned after the first column (`Name`), opening a dropdown of actions on click, and that the first column header should be titled `Name` rather than `First, Middle & Last Name`.
* **User Requirement**:
  1. Title the first column header **`Name`** and render the clean formatted full name (`{first_name} {middle_name?} {last_name}`).
  2. Position the Kebab trigger button (`⋮`) at the trailing edge of the first column (`Name`). Clicking `⋮` toggles a floating dropdown menu of actions (`Edit Details`, `Reset Password`, `Deactivate Account`).
* **Status**: Approved & Implemented in [`rules/04-ui-ux-standards.md`](./rules/04-ui-ux-standards.md), [`01-auth-rbac-and-otp-registration-requirements.md`](./docs/features/01-auth-rbac-and-otp-registration/01-auth-rbac-and-otp-registration-requirements.md), and [`design/prototype.html`](./docs/features/01-auth-rbac-and-otp-registration/design/prototype.html).

---

### UD-016: Remove HTTP Codes from Error Messages; Use Reference Table `description` for Display & `code` for Logic; Enforce 8-Char + Upper + Lower + Special Char Password Policy; Add Eye Toggle & Error Triggers to `ResetPasswordModal`; Make Sidebar Menu Labels User-Friendly
* **Date**: 2026-11-22
* **Area**: UI/UX, Auth & Database Standards
* **Context**: After inspecting the `StaffDrawer`, `ResetPasswordModal`, and Sidebar Navigation in the Feature 01 prototype, the user provided five critical refinements.
* **User Requirement**:
  1. **No HTTP Status Codes in Error Messages:** Never include `HTTP 400`, `HTTP 403`, `HTTP 409`, etc. in user-facing error banners, toasts, or validation text.
  2. **Reference Table `code` vs. User-Friendly `description`:** Every reference table (`roles`, `genders`, etc.) must pair `code` (for internal business logic) with a user-friendly `description` (for UI display: `Administrator`, `Gym Owner`, `Front Desk Staff`, `Gym Member`). Do not display `Semi-Access`, `Full Access`, `Almost Full Access`, or raw database codes in UI selects or badges.
  3. **New System-Wide Password Policy:** All passwords (Initial Password, Registration, Forgot Password, Reset Password) must be at least **8 characters** and include at least **1 lowercase letter**, **1 uppercase letter**, and **1 special character**.
  4. **`ResetPasswordModal` Eye Toggle & Error Triggers:** Include interactive eye-icon visibility toggles and testable inline validation error states inside `ResetPasswordModal`.
  5. **Understandable Sidebar Menu Options:** Use clean, understandable menu names (`Dashboard`, `Members`, `Membership Plans`, `Attendance`, `Staff Management`, `Settings`) without route URLs or technical jargon.
* **Status**: Approved & Implemented across `rules/`, `01-auth-rbac-and-otp-registration-requirements.md`, `01-auth-rbac-and-otp-registration-specs.md`, and `design/prototype.html`.

---

### UD-017: Scope Feature 02 to Pure Duration-Based Access Plans (in Days) and Bank Visit/Session Packs into `backlog.md` (`BL-001`)
* **Date**: 2026-11-22
* **Area**: Feature 02 (`02-dynamic-membership-plans`) & Backlog Governance
* **Context**: When planning Feature 02 (`02-dynamic-membership-plans`), the user chose to keep active membership plans focused purely on **Duration-Based Access Plans** (measured in `duration_days`: *Day Access = 1 day, Week Access = 7 days, Month Access = 30 days, 90-Days Access = 90 days*, plus any custom day duration), while banking Visit/Session Packs into a dedicated backlog document.
* **User Requirement**:
  1. Scope Feature 02 to **Duration-Based Access Plans** (`duration_days` $\ge 1$).
  2. Create [`backlog.md`](./backlog.md) at the project root and record **Visit / Session-Based Membership Packs** (`BL-001`) for a future release.
* **Status**: Approved & Codified (`backlog.md` created).

---

### UD-018: Approve 4 User Stories (`US-PLAN-01` to `US-PLAN-04`) and Deliver Requirements, Specs & Interactive Design Prototype for `02-dynamic-membership-plans`
* **Date**: 2026-11-22
* **Area**: Feature 02 (`02-dynamic-membership-plans`)
* **Context**: The user reviewed and approved the 4 planned User Stories for Feature 02 (`US-PLAN-01` through `US-PLAN-04`).
* **User Requirement**: Generate `02-dynamic-membership-plans-requirements.md`, `02-dynamic-membership-plans-specs.md`, and `design/prototype.html` inside `docs/features/02-dynamic-membership-plans/` enforcing first-column (`Name`) Kebab dropdown menus, humanized error messages (zero HTTP codes), user-friendly role descriptions, 540px `PlanDrawer` with live 12% BIR VAT breakdown, plan duplication, and safe soft-deactivation.
* **Status**: Approved & Implemented in `docs/features/02-dynamic-membership-plans/`.

---

### UD-019: Walk-In Registration with Optional Email/Portal Login Creation & Reference Table (`freeze_reasons`) Dropdown for Subscription Freezes
* **Date**: 2026-11-22
* **Area**: Feature 03 (`03-members-portal-and-subscriptions`)
* **Context**: When planning Feature 03, we clarified how walk-in member registration in `MemberDrawer` handles Member Portal login accounts, and how subscription freeze reasons should be captured in `FreezeModal`.
* **User Requirement**:
  1. **Walk-In Member Registration (`MemberDrawer`):** Mobile Phone is required (`phone *`), while Email is optional for quick walk-in registration. If an Email + Initial Password (meeting the 8-char + upper + lower + special char policy) are entered in `MemberDrawer`, the system automatically creates their verified `MEMBER` user account (`is_email_verified = true`) so they can log into the Member Portal immediately.
  2. **Reference Table Dropdown for Freeze Reasons (`freeze_reasons`):** Instead of a free-text input, use a reference table `freeze_reasons(code VARCHAR(30) PRIMARY KEY, description VARCHAR(100) NOT NULL)` rendered as a dropdown in `FreezeModal` (displaying user-friendly `description` values such as `Medical or Injury Recovery`, `Out-of-Town Travel / Vacation`, `Work or Academic Schedule`, `Personal or Family Emergency`, `Other Approved Hold`). When unfrozen, `end_date` automatically extends by the exact number of frozen days elapsed.
* **Status**: Approved & Codified.

---

### UD-020: Approve 6 User Stories (`US-MEM-01` to `US-MEM-06`) and Deliver Requirements, Specs & Interactive Design Prototype for `03-members-portal-and-subscriptions`
* **Date**: 2026-11-22
* **Area**: Feature 03 (`03-members-portal-and-subscriptions`)
* **Context**: The user reviewed and approved the 6 planned User Stories for Feature 03 (`US-MEM-01` through `US-MEM-06`).
* **User Requirement**: Generate `03-members-portal-and-subscriptions-requirements.md`, `03-members-portal-and-subscriptions-specs.md`, and `design/prototype.html` inside `docs/features/03-members-portal-and-subscriptions/` covering both the Backoffice Member Directory (`/members` with 540px `MemberDrawer`, 540px `SubscriptionDrawer`, `ApproveRequestModal`, `FreezeModal` with `freeze_reasons` dropdown, `UnfreezeModal`, `CancelSubscriptionModal`, `MemberHistoryModal`) and the Dedicated Gym Member Landing Portal (`/member-portal` with active countdown hero card, `RequestPlanModal`, and profile self-update).
* **Status**: Approved & Implemented in `docs/features/03-members-portal-and-subscriptions/`.

---

### UD-021: Add a Review & Confirmation Step Upon Adding a Member Before Activating and Confirming
* **Date**: 2026-11-22
* **Area**: Feature 03 (`03-members-portal-and-subscriptions`)
* **Context**: After inspecting Feature 03's Add Member flow, the user requested adding a dedicated Review step/view upon adding a member before activating and confirming the member record and subscription.
* **User Requirement**:
  * When adding a new member (`+ Add Walk-In Member`), present a **Review & Confirm Step / View** before committing and activating the member and their initial membership plan.
  * The Review screen must display the complete summary of:
    1. **Member Personal & Contact Details:** Formatted full name (`First Name`, `Middle Name`, `Last Name`), Mobile Phone Number, Gender (`genders.description`), Birth Date, and Portal Login Account status (`Email Address` if enabled, or `Walk-In Profile Only`).
    2. **Membership Plan & Validity Details:** Selected Membership Plan (*Day Access, Week Access, Month Access, 90-Days Access*, or `No Initial Plan — Profile Only`), Start Date $\to$ End Date validity window, and 12% BIR VAT-inclusive price breakdown (`Vatable Sales Net`, `12% Output VAT`, `Total Plan Price`).
    3. **Actions:** `← Back to Edit Details` (to correct any field before saving) and `Confirm & Activate Member` (executes the atomic database creation & subscription activation).
* **Status**: Approved & Implemented in `docs/features/03-members-portal-and-subscriptions/`.

---

### UD-022: Approve 5 User Stories (`US-ATT-01` to `US-ATT-05`), Staff Manual Lookup Fallback & Owner/Admin Static Gym Venue QR Regeneration for `04-two-way-qr-attendance`
* **Date**: 2026-11-22
* **Area**: Feature 04 (`04-two-way-qr-attendance`)
* **Context**: When planning Feature 04 (`04-two-way-qr-attendance`), we confirmed two operational safeguards alongside the 5 User Stories (`US-ATT-01` through `US-ATT-05`):
  1. **Front-Desk Search / Manual Lookup Fallback:** Alongside the Camera QR Scanner on `/attendance`, include a quick Front-Desk Search / Manual Lookup bar so Staff can check in a member by Name, Mobile Phone, or `MEM-YYYY-XXXX` if their phone battery died.
  2. **Static Gym Venue QR Token Regeneration (`Administrator` & `Gym Owner` only):** Allow `Administrator` and `Gym Owner` to regenerate the Static Gym Venue QR token (with a warning confirmation modal that invalidates the old printed poster), while `Front Desk Staff` can view and print the poster (`@media print`).
* **User Requirement**: Generate `04-two-way-qr-attendance-requirements.md`, `04-two-way-qr-attendance-specs.md`, and `design/prototype.html` inside `docs/features/04-two-way-qr-attendance/` covering both QR scan directions, reference tables (`attendance_scan_modes`, `attendance_statuses`) with user-friendly descriptions, 5-minute duplicate scan cooldown, and first-column (`Name`) Kebab dropdown actions.
* **Status**: Approved & Implemented in `docs/features/04-two-way-qr-attendance/`.

---

### UD-023: Approve 5 User Stories (`US-DASH-01` to `US-DASH-05`), Global 540px `NotificationDrawer` + Dashboard Feed, and Admin-Only Email SMTP/Audit Settings
* **Date**: 2026-11-22
* **Area**: Feature 05 (`05-owner-notifications-dashboard-and-settings`)
* **Context**: When planning Feature 05, the user approved providing both a global top-right Notification Bell opening a 540px slide-in `NotificationDrawer` AND a live Recent Notifications panel on the Owner's `/dashboard`, along with the 5 User Stories (`US-DASH-01` through `US-DASH-05`).
* **User Requirement**: Generate `05-owner-notifications-dashboard-and-settings-requirements.md`, `05-owner-notifications-dashboard-and-settings-specs.md`, and `design/prototype.html` inside `docs/features/05-owner-notifications-dashboard-and-settings/` covering:
  1. Owner In-App Notification Center (`notification_types` reference table with user-friendly descriptions, 540px `NotificationDrawer` + `/dashboard` feed).
  2. Membership & Two-Way QR Attendance Analytics Dashboard (`Today`, `Last 7 Days`, `This Month`, Peak Check-In Hours chart, Plan Distribution chart).
  3. Expiring Soon & Pending Approval Action Table with first-column (`Name`) Kebab dropdown (`⋮`).
  4. Settings (`/settings`) split into Gym Profile & Venue QR Settings (`Gym Owner` & `Administrator`) vs. System Audit Logs (`Administrator` only).
* **Status**: Approved & Updated by `UD-024`.

---

### UD-024: Do Not Expose Email SMTP Server Configuration in the Frontend UI or REST API (Keep Strictly in Server-Side `.env`)
* **Date**: 2026-11-22
* **Area**: Security & Feature 05 (`05-owner-notifications-dashboard-and-settings`)
* **Context**: After inspecting Feature 05's Settings view, the user instructed not to expose Email SMTP Server Configuration in the UI.
* **User Requirement**:
  * Never expose Email SMTP server configuration (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) in the frontend Settings UI, database `gym_settings` table, or REST API endpoints.
  * Keep all SMTP credentials strictly inside server-side environment variables (`backend/.env`).
  * In `/settings`, provide **Gym Profile & Static Venue QR Configuration** (for `Gym Owner` and `Administrator`) and **System Audit Logs** (for `Administrator` only).
* **Status**: Approved & Implemented across `rules/03-auth-and-security.md`, `05-owner-notifications-dashboard-and-settings-requirements.md`, `05-owner-notifications-dashboard-and-settings-specs.md`, and `design/prototype.html`.

---

### UD-025: Approve 5 User Stories (`US-MOB-01` to `US-MOB-05`), Role-Adaptive Bottom Tabs & Mobile Action Sheets / Slide-Up Modals for `06-ionic-mobile-app`
* **Date**: 2026-11-22
* **Area**: Feature 06 (`06-ionic-mobile-app`)
* **Context**: When planning Feature 06 (`06-ionic-mobile-app` inside `mobile/`), the user confirmed the mobile navigation pattern, thumb-friendly CRUD/Kebab ergonomics, and all 5 User Stories (`US-MOB-01` through `US-MOB-05`).
* **User Requirement**:
  1. **Role-Adaptive Bottom Tabs + Side Menu (`IonTabBar` + `IonMenu`):**
     * `Gym Member` (`MEMBER`): 4-tab bottom bar (`My Pass`, `Scan Gym QR`, `Plans`, `Profile`).
     * `Administrator`, `Gym Owner`, `Front Desk Staff`: 4-tab bottom bar (`Dashboard`/`Members`, `QR Scanner`, `Plans`, `More/Menu`) plus top-right **Owner Notification Bell** badge.
  2. **Mobile Bottom Action Sheets (`IonActionSheet`) & Slide-Up Sheet Modals (`IonModal`):**
     * Place the `⋮` Kebab trigger next to the **`Name`** header on every mobile card; tapping `⋮` opens a mobile bottom action sheet (`IonActionSheet`).
     * Render CRUD forms inside full-height slide-up sheet modals (`IonModal`) preserving all desktop validations, the mandatory Step 2 **Review & Confirm Before Activating** view on Add Member (`UD-021`), the `freeze_reasons` reference dropdown (`UD-019`), and zero HTTP status codes (`UD-016`).
* **Status**: Approved & Implemented in `docs/features/06-ionic-mobile-app/`.

---

### UD-026: Phase 0 Mandatory Agent Skills Installation & Verification Gate Completed (9 Official Skills)
* **Date**: 2026-11-22
* **Area**: Phase 0 Skills Gate
* **Context**: Per Rule 4 ([`rules/01-operating-rules.md`](./rules/01-operating-rules.md)), prompted the user via `ask_question` before any Node.js, Docker, or runtime scaffolding.
* **User Requirement**: Install and verify all 9 official skills from [`docs/required-skills.md`](./docs/required-skills.md) (`frontend-design`, `web-design-guidelines`, `react-best-practices`, `ui-ux-pro-max`, `code-review`, `backend-patterns`, `ui-animation`, `taste-skill`, `impeccable`) in workspace `.agents/skills/` (gitignored) and global Antigravity paths (`~/.gemini/antigravity/skills/`, `~/.agents/skills/`).
* **Status**: Approved & Implemented (`9 / 9 SKILL.md` verified across all 3 target paths).
