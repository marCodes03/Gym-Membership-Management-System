# Antigravity Operating Rules: Gym Membership Management System (`GEMINI.md`)

> **Framework Architecture:** All operational, architectural, reusability, 4-role security, UI/UX, and sprint workflow rules for this system project are modularized inside the [`rules/`](./rules/) directory and must be strictly followed without exception.

---

## 1. Modular Rules Index (`rules/`)

Every agent or engineer working in this repository **MUST** consult and enforce the modular rule specifications below:

| Rule File | Scope & Responsibility |
| :--- | :--- |
| [**`rules/01-operating-rules.md`**](./rules/01-operating-rules.md) | **Core Agent Operating Rules:** Proactive clarification via `ask_question` with `(Recommended)` first, mandatory `decisions.md` logging (`UD-XXX`), feature documentation sync (`docs/features/`), and Phase 0 skill installation gate. |
| [**`rules/02-architecture-and-db.md`**](./rules/02-architecture-and-db.md) | **Architecture, Reusability & Database:** Shared Express + PostgreSQL 16 backend serving React 18 Web (`frontend/`) + Ionic React Mobile (`mobile/`), **Mandatory Code Reusability & DRY Architecture Rule**, `UUID` vs. natural `code` PKs, ACID transactions (`FOR UPDATE`), and 12% BIR VAT-inclusive math. |
| [**`rules/03-auth-and-security.md`**](./rules/03-auth-and-security.md) | **4-Role Auth, Public Registration & Email SMTP OTP:** Strict 4-role RBAC (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`), Public Member Registration (`/register`), 6-digit Email SMTP OTP verification (`nodemailer`) for Registration & Forgot Password, `bcryptjs`, and rate limiting. |
| [**`rules/04-ui-ux-standards.md`**](./rules/04-ui-ux-standards.md) | **UI/UX, Member Portal & Dual-Platform Ergonomics:** Backoffice collapsible sidebar (`ADMIN`, `OWNER`, `STAFF`) vs. Dedicated Member Landing Portal (`MEMBER`), Two-Way QR Attendance UI, Owner Notification Bell, 540px slide-in drawers, Ionic Mobile parity, and flat SVG icons (`SvgIcon`). |
| [**`rules/05-workflow-and-docs-sync.md`**](./rules/05-workflow-and-docs-sync.md) | **Module-Chunked Sprint Workflow:** **6 Numbered Sprints (`Sprint 1` to `Sprint 6`)** after Phase 0 & Foundation, Sprint Review Gates, and mandatory zero-drift synchronization with [`docs/features/`](./docs/features/). |

---

## 2. Quick-Reference Core Operating Mandates

### Rule 1: Proactive Clarification with Options ([`rules/01-operating-rules.md`](./rules/01-operating-rules.md))
* Never assume or guess when a prompt is ambiguous or has multiple implementation paths.
* Always ask structured multiple-choice questions using `ask_question` with the recommended choice first (`(Recommended)`).

### Rule 2: Mandatory Decision Logging ([`decisions.md`](./decisions.md) & [`decision.md`](./decision.md))
* Continuously maintain [`decisions.md`](./decisions.md) in the project root for all user-driven requirement, feature, and UX decisions (`UD-001`, `UD-002`, ...).
* Record lower-level engineering and architectural decisions (ADRs) in [`decision.md`](./decision.md) (`ADR-001`, ...).

### Rule 3: Mandatory Feature Requirements Documentation Sync ([`docs/features/`](./docs/features/))
* Whenever code changes are completed, immediately update the corresponding module PRD in [`docs/features/`](./docs/features/) (`01` through `06`) so code and documentation have zero drift.

### Rule 4: Mandatory Skill Installation Before Environment Setup ([`rules/01-operating-rules.md`](./rules/01-operating-rules.md))
* **Phase 0 Gate:** Before running `npm install`, `docker-compose up`, or scaffolding runtime dependencies, prompt the user via `ask_question` for the skills to install and verify them in `.agents/skills/` and global skill directories.
* **Gitignore Skills:** Always ensure `.agents/` and `.agents/skills/` are excluded in [`.gitignore`](./.gitignore) while tracking [`docs/required-skills.md`](./docs/required-skills.md).

### Rule 5: Module-Chunked Numbered Sprints & Code Reusability ([`rules/02`](./rules/02-architecture-and-db.md) & [`rules/05`](./rules/05-workflow-and-docs-sync.md))
* Deliver the application in **6 numbered Sprint Module Chunks (`Sprint 1` to `Sprint 6`)** with a user Review Gate after each sprint.
* Enforce **Code Reusability** across `backend/`, `frontend/` (Web), and `mobile/` (Ionic React) via shared services, hooks, validators, QR utilities, and parameterized UI primitives.
