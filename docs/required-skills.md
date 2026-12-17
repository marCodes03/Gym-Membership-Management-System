# Required Agent Skills Specification (`docs/required-skills.md`)

> **Governance Rule ([`rules/01-operating-rules.md`](../rules/01-operating-rules.md)):** Before executing **Phase 1 / Sprint 1** (Node.js / `npm install`, Docker PostgreSQL setup, or runtime scaffolding for `backend/`, `frontend/`, or `mobile/`), all required agent skills listed below must be confirmed by the user and installed into both the project workspace (`.agents/skills/`) and global Antigravity skill directories (`~/.gemini/antigravity/skills/`, `~/.agents/skills/`).
>
> *Note: For brand identity, color tokens (Black, Gray, Royal Blue, Silver Gray), and typography specifications for **Mad Max Gym**, refer to [`brand.md`](../brand.md).*

---

## 1. Official Required Skills List (9 External Skill Repositories)

The following **9 curated agent skills** are required for building, styling, animating, and auditing the **Mad Max Gym — Gym Membership Management System** across Backend (`backend/`), React Web (`frontend/`), and Ionic React Mobile (`mobile/`):

| # | Skill Name | Official Source Repository URL | Category | Purpose in Project |
| :--- | :--- | :--- | :--- | :--- |
| **01** | `frontend-design` | https://github.com/anthropics/skills/tree/main/skills/frontend-design | Frontend Architecture & UI | Guides distinctive, reusable component architecture (`AppShell`, `MemberPortalShell`, 540px `Drawer`, `Modal`, QR Pass cards, Ionic mobile views) adhering to [`brand.md`](../brand.md). |
| **02** | `web-design-guidelines` | https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines | Accessibility, Forms & UX Polish | Enforces keyboard focus management (`Esc` dirty-drawer guard, 6-digit OTP auto-advance inputs), semantic labels with required asterisks (`*`), eye-icon toggles, and contrast compliance. |
| **03** | `react-best-practices` | https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices | React 18 & Ionic React Reusability | Governs DRY React 18 hooks, shared API services between `frontend/` and `mobile/`, `AuthContext` / `NotificationContext`, and rendering performance. |
| **04** | `ui-ux-pro-max` | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill | High-Velocity Touch & Mobile UX | Drives touch-friendly ergonomics ($\ge 48\text{px}$ tap targets), two-way QR scanning UX, Owner Notification Center feed, in-column Kebab menus (`⋮`), and shimmer skeleton loaders. |
| **05** | `code-review` | https://github.com/mattpocock/skills/tree/main/skills/engineering/code-review | Engineering Audit & 4-Role Security | Audits parameterized SQL queries, `bcryptjs` hashing, hashed SMTP OTP verification limits, `express-rate-limit`, and strict 4-role RBAC guards (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`). |
| **06** | `backend-patterns` | https://github.com/affaan-m/ECC/tree/main/skills/backend-patterns | Express API, SMTP & ACID Transactions | Enforces layered backend architecture (`Routes -> Middlewares -> Controllers -> Services -> DB`), `FOR UPDATE` row locking on subscriptions and QR attendance, `nodemailer` SMTP OTP delivery, and standardized JSON envelopes. |
| **07** | `ui-animation` | https://github.com/mblode/agent-skills/tree/main/skills/ui-animation | Tactile Motion & Transitions | Implements responsive 540px drawer slide-ins, symmetric modal transitions, `75ms` tactile button depression, and QR scan feedback animations. |
| **08** | `taste-skill` | https://github.com/Leonxlnx/taste-skill | Visual Restraint & Aesthetic Craft | Ensures high-taste visual hierarchy across Backoffice and Member Portal, zero-emoji flat SVG iconography (`SvgIcon`), and cohesive metallic/royal-blue surface contrast. |
| **09** | `impeccable` | https://github.com/pbakaus/impeccable | Zero-Defect Polish & Precision | Enforces pixel-level alignment, tabular monospace numeric precision (`tabular-nums`), zero layout shift during shimmer loading, and printable Static Gym Venue QR / Member QR Pass formatting. |

---

## 2. Skill Mapping to the 6 Numbered Sprints (`docs/features/`)

| Sprint & Feature Module (`docs/features/`) | Primary Active Skills |
| :--- | :--- |
| **Sprint 1 (`01-auth-rbac-and-otp-registration`):** Auth, 4-Role RBAC (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`), Public Registration & Email SMTP OTP | `backend-patterns`, `code-review`, `react-best-practices`, `web-design-guidelines`, `impeccable` |
| **Sprint 2 (`02-dynamic-membership-plans`):** Dynamic Membership Plans (*Day, Week, Month, 90-Days, Custom*) | `frontend-design`, `ui-ux-pro-max`, `taste-skill`, `backend-patterns`, `web-design-guidelines` |
| **Sprint 3 (`03-members-portal-and-subscriptions`):** Member Directory, Member Landing Portal, Plan Requests (`PENDING` $\to$ `ACTIVE`) & Subscriptions | `frontend-design`, `ui-ux-pro-max`, `backend-patterns`, `react-best-practices`, `taste-skill` |
| **Sprint 4 (`04-two-way-qr-attendance`):** Two-Way QR Attendance (Staff Scans Member QR $\leftrightarrow$ Member Scans Static Gym QR) | `ui-ux-pro-max`, `ui-animation`, `backend-patterns` *(`FOR UPDATE` + 5-min cooldown)*, `impeccable` |
| **Sprint 5 (`05-owner-notifications-dashboard-and-settings`):** Owner In-App Notifications, Analytics Dashboard & Admin SMTP/System Settings | `frontend-design`, `react-best-practices`, `taste-skill`, `ui-animation`, `code-review` |
| **Sprint 6 (`06-ionic-mobile-app`):** Ionic React Mobile App (`mobile/`) Full 4-Role Parity | `react-best-practices`, `frontend-design`, `ui-ux-pro-max`, `ui-animation`, `impeccable` |

---

## 3. Phase 0 Installation & Verification Checklist

Per **Rule 4 ([`rules/01-operating-rules.md`](../rules/01-operating-rules.md))**, before running `npm install`, `docker-compose up`, or scaffolding application code:

1. **Workspace Target Path:**
   ```
   c:\Users\ETI\source\repos\Gym Membership Management System\.agents\skills\<skill-name>\SKILL.md
   ```
2. **Global Antigravity Target Paths:**
   ```
   C:\Users\ETI\.gemini\antigravity\skills\<skill-name>\SKILL.md
   C:\Users\ETI\.agents\skills\<skill-name>\SKILL.md
   ```
3. **Verification & `.gitignore` Gate:**
   * Confirm every installed skill folder contains its `SKILL.md` manifest and any associated `references/`, `rules/`, or `scripts/` directories before proceeding to **Phase 1 / Sprint 1**.
   * Verify that `.agents/` and `.agents/skills/` are listed in the root [`.gitignore`](../.gitignore) so downloaded skill directories are excluded from Git commits while [`docs/required-skills.md`](./required-skills.md) remains tracked as the source-controlled manifest.
