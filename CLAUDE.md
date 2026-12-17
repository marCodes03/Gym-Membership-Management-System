# CLAUDE.md — Technical Operating Guide: Gym Membership Management System

This file is the primary technical operating guide for building and maintaining the **Gym Membership Management System**. It references the modular rule specifications in [`rules/`](./rules/) and the feature specifications in [`docs/features/`](./docs/features/) so that any AI assistant or developer writes clean, reusable, consistent, and production-grade code across Backend (`backend/`), Web (`frontend/`), and Mobile (`mobile/`).

---

## 0. Modular Rules Reference (`rules/`)

All project rules are organized inside [`rules/`](./rules/). **Always read and enforce these rule files before making changes:**

1. [**`rules/01-operating-rules.md`**](./rules/01-operating-rules.md) — Proactive Clarification (`ask_question`), Mandatory `decisions.md` Logging (`UD-XXX`), Feature PRD Sync (`docs/features/`), and Phase 0 Skills Gate.
2. [**`rules/02-architecture-and-db.md`**](./rules/02-architecture-and-db.md) — Multi-Client Full-Stack Architecture (`backend/`, `frontend/`, `mobile/`), **Mandatory Code Reusability & DRY Architecture Rule**, Layered Services, `UUID` vs. Natural `code` Primary Keys, Sequences, ACID Transactions (`FOR UPDATE`), and 12% BIR Inclusive VAT.
3. [**`rules/03-auth-and-security.md`**](./rules/03-auth-and-security.md) — 4-Role Reference-Driven RBAC (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`), External Public Member Registration (`/register`), 6-Digit Email SMTP OTP Verification (`nodemailer` for Registration & Forgot Password), `bcryptjs`, and Rate Limiting.
4. [**`rules/04-ui-ux-standards.md`**](./rules/04-ui-ux-standards.md) — Role-Adaptive Layout (Backoffice Collapsible Sidebar vs. Dedicated Member Landing Portal), Two-Way QR Scanner/Poster UI, Owner Notification Bell & Panel, 540px Slide-In CRUD Drawers, Unsaved Changes Guard, Ionic React Mobile Parity, and Flat SVG Icons (`SvgIcon`).
5. [**`rules/05-workflow-and-docs-sync.md`**](./rules/05-workflow-and-docs-sync.md) — **Module-Chunked Numbered Sprint Delivery Style (`Sprint 1` to `Sprint 6`)** with Sprint Review Gates and PRD Synchronization Standards.

---

## 1. Numbered Sprint & Feature Modules Index (`docs/features/`)

Per [`decisions.md`](./decisions.md) (`UD-005` through `UD-011`), the system is organized into **6 Module Chunks delivered across 6 Numbered Sprints**:

| Sprint | Module Path (`docs/features/`) | Core Scope & Capabilities |
| :--- | :--- | :--- |
| **Sprint 1** | `01-auth-rbac-and-otp-registration` | 4-Role RBAC (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`), Public Member Self-Registration (`/register`) with 6-digit Email SMTP OTP verification, Forgot Password with 6-digit Email SMTP OTP reset, and Owner/Staff account management (`StaffDrawer`, `ResetPasswordModal`). |
| **Sprint 2** | `02-dynamic-membership-plans` | Seeded plans (**Day Access**, **Week Access**, **Month Access**, **90-Days Access**) + unlimited custom plans (`PlanDrawer`), dynamic duration/visit validation, 12% BIR VAT-inclusive PHP pricing, plan duplication & safe activation/deactivation. |
| **Sprint 3** | `03-members-portal-and-subscriptions` | Backoffice Member Directory (`MemberDrawer`) + Dedicated `MEMBER` Landing Portal (`/member-portal`), Member Plan Requests (`PENDING` $\to$ Owner Notification $\to$ `ACTIVE` approval), date-stacked renewals, and freeze/unfreeze date-extension math. |
| **Sprint 4** | `04-two-way-qr-attendance` | **Direction 1:** Staff/Owner/Admin scans Member's generated QR code upon entry; **Direction 2:** Member scans the establishment's printable **Static Gym Venue QR Code** poster from their phone; active-plan validation, 5-minute duplicate scan cooldown, and attendance history. |
| **Sprint 5** | `05-owner-notifications-dashboard-and-settings` | Owner In-App Notification Center (`NotificationBell` covering New Registrations/Plan Requests, Expiring/Expired Subscriptions, Attendance Alerts, and Staff Actions Audit), Membership Analytics Dashboard, and Admin System/SMTP Settings. |
| **Sprint 6** | `06-ionic-mobile-app` | **Ionic React (`@ionic/react` + Capacitor)** Mobile Application inside `mobile/` with full feature parity across all 4 roles (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`), sharing core API services, hooks, and QR utilities with `frontend/`. |

---

## 2. Repository Layout Blueprint

```
Gym Membership Management System/
├── GEMINI.md                             # Antigravity operating rules & rules/ index
├── CLAUDE.md                             # Technical operating guide & 6-Sprint module index
├── AGENTS.md                             # Detailed agent architecture & workflow guide
├── brand.md                              # Mad Max Gym brand identity, color tokens & typography
├── decisions.md                          # User-Driven Requirements & Feature Decisions (UD-XXX)
├── decision.md                           # Architecture Decision Records (ADR-XXX)
├── rules/                                # Modular project rule specifications
│   ├── 01-operating-rules.md
│   ├── 02-architecture-and-db.md
│   ├── 03-auth-and-security.md
│   ├── 04-ui-ux-standards.md
│   └── 05-workflow-and-docs-sync.md
├── docs/
│   ├── required-skills.md                # Official 9 required external agent skills (Phase 0 Gate)
│   ├── assets/                           # Mad Max Gym master raster & SVG vector logos
│   └── features/                         # 6 Sprint Feature PRD specifications
├── backend/                              # Express.js REST API (/api/v1/*) + PostgreSQL + Nodemailer SMTP
├── frontend/                             # React 18 + Vite + Tailwind CSS Web App (All 4 Roles + Public /register)
└── mobile/                               # Ionic React (@ionic/react + Capacitor) Mobile App (Full 4-Role Parity)
```

---

## 3. Database, Reusability & Transaction Golden Rules

1. **Primary Keys:**
   * **Entity & Transactional Tables:** `id UUID PRIMARY KEY DEFAULT gen_random_uuid()` (`users`, `members`, `membership_plans`, `member_subscriptions`, `attendance_logs`, `otp_verifications`, `notifications`, `audit_logs`)
   * **Reference / Lookup Tables:** `code VARCHAR(30) PRIMARY KEY` (`roles`, `genders`, `plan_types`, `membership_statuses`, `otp_purposes`, `notification_types`).
2. **Mandatory Code Reusability:** Write modular, zero-duplication services, hooks, validators, and UI primitives (`Drawer`, `Modal`, `SvgIcon`, `QrCodeSvg`, `QrCameraScanner`, `NotificationBell`) shared across views and portable between `frontend/` and `mobile/`.
3. **ACID Pessimistic Locking (`FOR UPDATE`):** All OTP verifications, subscription state transitions (`PENDING` $\to$ `ACTIVE`, renewals, freezes), and two-way QR attendance scans must execute inside `BEGIN ... COMMIT` transactions with row locking.
4. **12% BIR VAT-Inclusive Standard:** Membership plan prices are tax-inclusive ($\text{VAT} = \text{Total} - \text{Total} / 1.12$) with historical `plan_name_snapshot` and `plan_price_at_purchase` frozen on each subscription.
