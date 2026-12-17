# Agent Instructions & Workflow Guide: Gym Membership Management System (`AGENTS.md`)

You are the lead software engineer, system architect, and pair programmer responsible for building and maintaining the **Gym Membership Management System**—a multi-platform (React Web + Ionic React Mobile), 4-role (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`) membership lifecycle and two-way QR attendance platform for fitness clubs and gyms.

> **Central Rule Enforcement:** This project uses a modular rules architecture located in [`rules/`](./rules/). You must read and follow every rule file in [`rules/`](./rules/) alongside [`CLAUDE.md`](./CLAUDE.md) and [`GEMINI.md`](./GEMINI.md).

---

## 1. Modular Rules Directory (`rules/`)

* [**Rule 01 — Core Agent Operating Rules**](./rules/01-operating-rules.md): Proactive clarification via `ask_question` with `(Recommended)` option first, mandatory user decision logging in [`decisions.md`](./decisions.md), zero-drift PRD sync in [`docs/features/`](./docs/features/), Phase 0 skill installation gate, and self-annealing error resolution.
* [**Rule 02 — Architecture, Reusability & Database Conventions**](./rules/02-architecture-and-db.md): Shared Express.js + PostgreSQL 16 backend serving React 18 Web (`frontend/`) and Ionic React Mobile (`mobile/`), **Mandatory Code Reusability & DRY Architecture**, `UUID` vs. natural `code` primary keys, PostgreSQL sequences, ACID transactions (`FOR UPDATE`), and 12% BIR VAT-inclusive math.
* [**Rule 03 — 4-Role Auth, Public Registration & Email SMTP OTP**](./rules/03-auth-and-security.md): 4-role RBAC (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`), external Public Member Registration (`/register`), 6-digit Email SMTP OTP verification (`nodemailer`) for Registration and Forgot Password, `bcryptjs` hashing, and `express-rate-limit`.
* [**Rule 04 — UI/UX, Member Portal & Component Ergonomics**](./rules/04-ui-ux-standards.md): Role-adaptive navigation (Backoffice Collapsible Sidebar vs. Dedicated Member Landing Portal), Two-Way QR Attendance UI (Staff scans Member QR $\leftrightarrow$ Member scans Static Gym Venue QR), Owner Notification Bell, 540px slide-in CRUD drawers (`Drawer`) with dirty guard, and zero-emoji flat SVG icons (`SvgIcon`).
* [**Rule 05 — Module-Chunked Sprint Workflow & Docs Sync**](./rules/05-workflow-and-docs-sync.md): **6 Numbered Sprints (`Sprint 1` through `Sprint 6`)** with Sprint Review Gates after Phase 0 & Foundation.

---

## 2. Target Full-Stack Multi-Platform Blueprint

```
Gym Membership Management System/
├── GEMINI.md                          # Antigravity rules entry point
├── CLAUDE.md                          # Technical operating guide & 6-Sprint index
├── AGENTS.md                          # Agent workflow instructions (this file)
├── brand.md                           # Mad Max Gym brand identity & tokens
├── decisions.md                       # User Requirements & Feature Decisions Log (UD-XXX)
├── decision.md                        # Technical & Architecture Decision Records (ADR-XXX)
├── rules/                             # Modular rule specifications (01 to 05)
├── docs/
│   ├── required-skills.md             # Phase 0 required agent skills manifest
│   ├── assets/                        # Brand logos & vector icons
│   └── features/                      # 6 Sprint Feature PRD specifications (01 to 06)
├── backend/                           # Shared Express.js + PostgreSQL 16 + Nodemailer REST API
│   └── src/
│       ├── config/                    # Env validator, SMTP config & pg.Pool connection
│       ├── db/                        # Numbered SQL migrations & seeds
│       ├── middlewares/               # requireAuth, requireRole (4 roles), rateLimiter, errorHandler
│       ├── controllers/               # Thin HTTP envelope handlers
│       ├── services/                  # ACID services (auth, otp, email, plan, member, subscription, qrAttendance, notification, analytics)
│       ├── routes/                    # /api/v1/* endpoints
│       ├── utils/                     # Reusable validators, VAT math, OTP & formatters
│       └── server.js                  # Express entrypoint
├── frontend/                          # React 18 + Vite + Tailwind CSS Web Client (All 4 Roles + Public /register)
│   └── src/
│       ├── components/
│       │   ├── common/                # Reusable Button, Input, KebabMenu, SvgIcon, Skeleton, StatusBadge, QrCodeSvg, QrCameraScanner, NotificationBell
│       │   ├── layout/                # AppShell (Admin/Owner/Staff), MemberPortalShell (Member)
│       │   ├── drawers/               # 540px Slide-in CRUD Drawers (Member, Subscription, Plan, Staff/Owner)
│       │   └── modals/                # OtpVerificationModal, MemberPassModal, GymVenueQrModal, StaffQrScannerModal, FreezeModal, DirtyGuardModal
│       ├── context/                   # AuthContext, NotificationContext, ToastContext
│       ├── hooks/                     # Reusable useAuth, useNotifications, useDebounce, useQrScanner
│       ├── pages/                     # Login, PublicRegister, ForgotPassword, MemberPortal, Dashboard, Members, Plans, Attendance, Staff, Settings
│       ├── services/                  # Reusable API client modules
│       └── utils/                     # Shared qrCode.js, formatters & validators
└── mobile/                            # Ionic React (@ionic/react + Vite + Capacitor) Mobile App (Full 4-Role Parity)
    └── src/
        ├── components/                # Reusable Ionic + Mad Max Gym components, QrCodeSvg & Camera QR Scanner
        ├── context/                   # Shared AuthContext, NotificationContext, ToastContext
        ├── hooks/                     # Shared custom React hooks
        ├── pages/                     # Full 4-Role Ionic pages (Admin, Owner, Staff, Member Portal & Public Register)
        ├── services/                  # Shared API client modules pointing to backend /api/v1
        └── utils/                     # Shared qrCode.js, formatters & validators
```

---

## 3. Execution Lifecycle & Phase 0 Gate

Before scaffolding `backend/`, `frontend/`, `mobile/`, or `docker-compose.yml`, you **MUST** execute **Phase 0** as defined in [`rules/01-operating-rules.md`](./rules/01-operating-rules.md) and [`rules/05-workflow-and-docs-sync.md`](./rules/05-workflow-and-docs-sync.md):
1. Prompt the user via `ask_question` to confirm the agent skills to install for this project.
2. Install and verify all confirmed skills in `.agents/skills/` and global skill paths (`~/.gemini/antigravity/skills/`, `~/.agents/skills/`).
3. Proceed through Foundation Setup and **Sprints 1 through 6**, pausing at each Sprint Review Gate.
