# Feature 06 Technical Specifications: Ionic React Mobile Application (`mobile/`) with Full 4-Role Parity (`06-ionic-mobile-app-specs.md`)

> **Sprint / Module:** Sprint 6 — `06-ionic-mobile-app`  
> **Companion Requirements:** [`06-ionic-mobile-app-requirements.md`](./06-ionic-mobile-app-requirements.md)  
> **Interactive Prototype:** [`design/prototype.html`](./design/prototype.html)

---

## 1. Multi-Platform Shared Architecture (`backend/`, `frontend/`, `mobile/`)

Per [`rules/02-architecture-and-db.md`](../../../rules/02-architecture-and-db.md) (`UD-010`, `UD-011`, `ADR-007`, `ADR-008`), the Ionic React Mobile App (`mobile/`) and React 18 Web App (`frontend/`) share the exact same Express.js REST API (`backend/`) and PostgreSQL 16 database, while reusing 100% of their core JavaScript/React domain logic.

```mermaid
flowchart TD
    subgraph SharedCore["Shared Portable Domain Logic (Reused in frontend/src/ & mobile/src/)"]
        API["services/api.js & Domain Service Wrappers\n(auth, plans, members, subscriptions, attendance, notifications, dashboard, settings)"]
        CTX["Context Providers & Custom Hooks\n(AuthContext, NotificationContext, ToastContext, useAuth, useNotifications, useDebounce)"]
        UTIL["Shared Validators, Math & QR Engine\n(validators.js, vatMath.js, subscriptionMath.js, qrCode.js, QrCodeSvg.jsx)"]
    end

    subgraph WebClient["frontend/ (React 18 + Vite + Tailwind CSS)"]
        WebBackoffice["Backoffice AppShell\n(230px/64px Collapsible Sidebar + 540px Slide-In Drawers)"]
        WebMember["MemberPortalShell\n(Desktop/Responsive Member Portal)"]
    end

    subgraph MobileClient["mobile/ (Ionic React @ionic/react + Vite + Capacitor)"]
        MobBackoffice["BackofficeMobileShell\n(4-Tab IonTabBar + IonHeader NotificationBell + IonActionSheet + Slide-Up IonModal Sheets)"]
        MobMember["MemberMobileShell\n(4-Tab IonTabBar: My Pass, Scan Gym QR, Plans, Profile)"]
    end

    Backend["backend/ (Express.js REST API /api/v1/* + Nodemailer SMTP via .env)"]
    DB[("PostgreSQL 16 Database\n(UUID Entity PKs + Natural code Reference PKs)")]

    WebBackoffice & WebMember --> SharedCore
    MobBackoffice & MobMember --> SharedCore
    SharedCore -->|"Bearer JWT over HTTPS / REST JSON"| Backend
    Backend -->|"ACID Transactions (FOR UPDATE)"| DB
```

---

## 2. `mobile/` Directory Blueprint & Reusable Module Mapping

```
mobile/
├── package.json                           # @ionic/react, @ionic/react-router, @capacitor/core, tailwindcss
├── capacitor.config.json                  # Capacitor appId ("com.madmaxgym.membership") & camera permissions
├── vite.config.js                         # Vite bundler pointing /api proxy to backend port 4700
├── index.html                             # Mobile viewport-fit=cover & Mad Max Gym fonts (Inter + Geist Mono)
└── src/
    ├── main.jsx                           # Ionic React setupIonicReact() entrypoint
    ├── App.jsx                            # Role-adaptive mobile router (Public -> MemberMobileShell vs BackofficeMobileShell)
    ├── assets/                            # Linked Mad Max Gym SVGs (mad-max-logo.svg, mad-max-icon.svg, mad-max-badge.svg)
    ├── context/                           # REUSED from frontend/src/context/ (AuthContext, NotificationContext, ToastContext)
    ├── hooks/                             # REUSED from frontend/src/hooks/ (useAuth, useNotifications, useDebounce)
    ├── services/                          # REUSED from frontend/src/services/ (api.js + domain service modules)
    ├── utils/                             # REUSED from frontend/src/utils/ (validators.js, vatMath.js, subscriptionMath.js, qrCode.js)
    ├── components/
    │   ├── common/
    │   │   ├── QrCodeSvg.jsx              # REUSED zero-dependency ISO/IEC 18004 SVG QR Code renderer
    │   │   ├── QrCameraScanner.jsx        # REUSED camera QR scanner (supports SCAN_MEMBER & SCAN_VENUE modes)
    │   │   ├── OtpCodeInput.jsx           # REUSED 6-digit numeric auto-advance OTP input
    │   │   ├── PasswordInput.jsx          # REUSED password field with eye-icon toggle & 8-char policy validation
    │   │   └── MobileKebabActionSheet.jsx # Mobile IonActionSheet triggered by ⋮ next to Name
    │   ├── layout/
    │   │   ├── BackofficeMobileShell.jsx  # IonHeader (with NotificationBell) + 4-Tab IonTabBar for ADMIN, OWNER, STAFF
    │   │   └── MemberMobileShell.jsx      # IonHeader + 4-Tab IonTabBar (My Pass, Scan Gym QR, Plans, Profile) for MEMBER
    │   └── sheets/                        # Full-height Slide-Up IonModal Sheets (replacing 540px desktop right drawers)
    │       ├── MobileMemberSheet.jsx      # Step 1 Details -> Step 2 Review & Confirm Before Activating (UD-021)
    │       ├── MobileSubscriptionSheet.jsx# Enroll / Date-Stacked Renewal Sheet with 12% VAT Breakdown
    │       ├── MobileFreezeSheet.jsx      # Freeze / Unfreeze Sheet with freeze_reasons reference dropdown (UD-019)
    │       ├── MobilePlanSheet.jsx        # Add / Edit / Duplicate Duration-Based Plan Sheet (12% VAT Breakdown)
    │       ├── MobileStaffSheet.jsx       # Add / Edit Staff Account & Reset Password Sheet
    │       └── MobileNotificationSheet.jsx# Slide-up Owner In-App Notification Center
    └── pages/
        ├── auth/                          # MobileLoginPage, MobileRegisterPage (with 6-digit OTP), MobileForgotPasswordPage
        ├── member/                        # MobileMyPassTab, MobileScanVenueTab, MobileMemberPlansTab, MobileMemberProfileTab
        └── backoffice/                    # MobileDashboardTab, MobileMembersTab, MobileQrScannerTab, MobilePlansTab, MobileMoreTab
```

---

## 3. Desktop-to-Mobile Ergonomic Adaptation Matrix

| UI Pattern / Rule | Web App (`frontend/`) Implementation | Ionic React Mobile App (`mobile/`) Implementation | Shared Underlying Logic |
| :--- | :--- | :--- | :--- |
| **Primary Navigation (`UD-016`, `UD-025`)** | 230px $\leftrightarrow$ 64px Collapsible Obsidian Sidebar (`AppShell`) for Backoffice; Top header (`MemberPortalShell`) for Member. | Role-Adaptive 4-Tab Bottom Bar (`IonTabBar`) + `More` Menu (`Dashboard`, `Members`, `QR Scanner`, `Plans`, `Staff Management`, `Settings`). | Same route permissions & 4-role hierarchy (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`). |
| **First-Column `Name` Kebab Action (`⋮` — `UD-015`)** | Floating dropdown menu anchored to the right edge of the first table column (`Name`). | **`⋮` Kebab button** placed at the right edge of each mobile card's **`Name`** header, opening a thumb-friendly **Bottom Action Sheet (`IonActionSheet`)**. | Same role-filtered action handlers (`Approve`, `Enroll/Renew`, `Freeze/Unfreeze`, `Edit`, `Cancel`). |
| **CRUD Forms & Dirty Guard (`UD-014`, `UD-021`)** | 540px Right Slide-In `Drawer` + `DirtyGuardModal`. | Full-Height Slide-Up Sheet Modal (`IonModal`) + `DirtyGuardModal` (including **Step 2: Review & Confirm Before Activating** on Add Member). | Same `validateStructuredName`, password regex, and `computeBirVatBreakdown`. |
| **Owner Notification Center (`UD-009`, `UD-023`)** | Top-right `NotificationBell` + 540px `NotificationDrawer` + `/dashboard` panel. | Top-right `IonHeader` `NotificationBell` + Slide-Up `MobileNotificationSheet` + Mobile Dashboard feed. | Same `NotificationContext` & `/api/v1/notifications` endpoints. |

---

## 4. API & Database Parity

Feature 06 introduces **zero duplicate database tables or separate mobile endpoints**. The Ionic React app (`mobile/`) authenticates against and consumes the exact `/api/v1/*` REST endpoints specified in Features 01 through 05:
* `/api/v1/auth/*` & `/api/v1/staff/*` (Feature 01)
* `/api/v1/plans/*` (Feature 02)
* `/api/v1/members/*`, `/api/v1/subscriptions/*`, & `/api/v1/member-portal/*` (Feature 03)
* `/api/v1/attendance/*` (Feature 04)
* `/api/v1/notifications/*`, `/api/v1/dashboard/*`, & `/api/v1/settings/*` (Feature 05)
