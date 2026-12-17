# Feature 06 Requirements: Ionic React Mobile Application (`mobile/`) with Full 4-Role Parity (`06-ionic-mobile-app-requirements.md`)

> **Sprint / Module:** Sprint 6 — `06-ionic-mobile-app`  
> **Companion Spec:** [`06-ionic-mobile-app-specs.md`](./06-ionic-mobile-app-specs.md)  
> **Interactive Prototype:** [`design/prototype.html`](./design/prototype.html)  
> **Platforms Covered:** Ionic React (`@ionic/react` + Vite + Capacitor) inside `mobile/` consuming the Shared Express/PostgreSQL Backend (`backend/`) and sharing core domain logic with `frontend/`

---

## 1. Module Overview & Scope

This module delivers the **Mad Max Gym Mobile Application (`mobile/`)** built with **Ionic React (`@ionic/react` + Vite + Capacitor)**, providing **100% feature parity across all 4 roles (`Administrator`, `Gym Owner`, `Front Desk Staff`, `Gym Member`)** against the exact same Express.js REST API (`/api/v1/*`) and PostgreSQL 16 database used by the Web Application (`frontend/`).

### Key Product & Architectural Rules Codified in Feature 06 (`UD-010` to `UD-025`)
1. **Mandatory Code Reusability Between `frontend/` and `mobile/` (`UD-011`, `ADR-008`):**
   * `mobile/src/` reuses the exact API client modules (`services/api.js`), React contexts (`AuthContext`, `NotificationContext`, `ToastContext`), custom hooks (`useAuth`, `useNotifications`, `useDebounce`, `useQrScanner`), validation & formatting utilities (`validators.js`, `vatMath.js`, `subscriptionMath.js`), and the zero-dependency ISO/IEC 18004 SVG QR Code generator (`qrCode.js` + `QrCodeSvg.jsx`) from `frontend/src/`.
2. **Role-Adaptive Mobile Navigation (`IonTabBar` + `IonMenu` — `UD-025`):**
   * **`Gym Member` (`MEMBER` Role):** Dedicated 4-tab bottom bar (`My Pass`, `Scan Gym QR`, `Plans`, `Profile`).
   * **Backoffice Roles (`Administrator`, `Gym Owner`, `Front Desk Staff`):** Role-filtered 4-tab bottom bar (`Dashboard` or `Members`, `QR Scanner`, `Plans`, `Menu / More`) paired with the top-right **Owner Notification Bell** badge opening the mobile Notification Sheet (`IonModal`).
3. **Thumb-Friendly Mobile Bottom Action Sheets & Slide-Up CRUD Sheets (`UD-015`, `UD-021`, `UD-025`):**
   * Every mobile entity card places the **`⋮` Kebab icon button** at the trailing right edge of the **`Name`** header. Tapping `⋮` launches a mobile **Bottom Action Sheet (`IonActionSheet`)** with context-aware actions.
   * All create and edit workflows (*Add Walk-In Member with Step 2 Review & Confirm Before Activating, Enroll/Renew Subscription, Add/Edit Membership Plan, Add/Edit Staff Account*) open inside full-height **Slide-Up Sheet Modals (`IonModal`)** with `DirtyGuardModal` protection.
4. **Full Enforcement of System-Wide Standards (`UD-014` to `UD-024`):**
   * Structured name inputs (`First Name *`, `Middle Name (Optional)`, `Last Name *`).
   * System-wide password policy (`8+` characters, `1` uppercase, `1` lowercase, `1` special character) with eye-icon visibility toggle.
   * Reference table `description` used for all UI displays (`Administrator`, `Gym Owner`, `Front Desk Staff`, `Gym Member`, `freeze_reasons`, `membership_statuses`, `attendance_scan_modes`, `attendance_statuses`, `notification_types`).
   * Zero HTTP status codes (`HTTP 400`, `HTTP 403`, etc.) in any user-facing error banner or toast.
   * Zero exposure of Email SMTP server configuration in the mobile UI (`UD-024`).

---

## 2. 4-Role Mobile Navigation & Capability Matrix

| Mobile Feature / Tab / Sheet | `Administrator` (`ADMIN`) | `Gym Owner` (`OWNER`) | `Front Desk Staff` (`STAFF`) | `Gym Member` (`MEMBER`) |
| :--- | :---: | :---: | :---: | :---: |
| **Mobile Sign In, Public Registration & Forgot Password OTP** | Yes | Yes | Yes | **Yes** |
| **Member Bottom Tab Bar (`My Pass`, `Scan Gym QR`, `Plans`, `Profile`)** | Preview | Preview | No | **Primary Mobile Shell** |
| **Backoffice Bottom Tab Bar (`Dashboard/Members`, `QR Scanner`, `Plans`, `More`)** | **Primary Mobile Shell** | **Primary Mobile Shell** | **Primary Mobile Shell (Starts on `Members`)** | No |
| **Top Header Owner Notification Bell & Slide-Up Notification Sheet** | **Yes** | **Yes (Primary Recipient)** | Pending Requests Badge | Own Plan Alerts |
| **Direction 1 Mobile Camera Scanner: Scan Arriving Member QR** | **Yes** | **Yes** | **Yes** | No |
| **Direction 2 Mobile Camera Scanner: Scan Static Gym Venue QR Poster** | View/Regenerate Poster | View/Regenerate Poster | View Poster | **Yes (Logs Self Check-In)** |
| **Mobile Slide-Up Add Member Sheet + Step 2 Review & Confirm (`UD-021`)** | **Yes** | **Yes** | **Yes** | No |
| **Mobile `FreezeModal` with `freeze_reasons` Dropdown (`UD-019`)** | **Yes** | **Yes** | **Yes** | No |
| **Mobile `PlanSheet` (12% VAT Breakdown) & `CancelSubscriptionModal`** | **Yes** | **Yes** | Read-Only Plans / No Cancel | Request Plan (`Pending Approval`) |
| **Mobile Staff Management (`StaffSheet`) & Gym Profile Settings** | **Yes (+ Audit Logs)** | **Yes (Staff Only, No Audit Logs)** | No | No |

---

## 3. User Stories, Mobile Ergonomics, States & Acceptance Criteria

---

### `US-MOB-01`: Mobile Sign In, Public Member Self-Registration & Dedicated Forgot Password Page with 6-Digit Email SMTP OTP

* **User Story:**  
  *As any user on a smartphone (`Administrator`, `Gym Owner`, `Front Desk Staff`, or prospective `Gym Member`), I want mobile-optimized Sign In, Public Member Registration (`First Name *`, `Middle Name`, `Last Name *` + 6-digit Email OTP), and a dedicated Forgot Password Page (`/forgot-password` + 6-digit Email OTP) inside the Ionic React app so that I can register, recover my password, and sign in from my phone.*

* **Behavioral Acceptance Criteria (`US-MOB-01`):**
  * **AC-01.1 (Touch-Friendly Auth & 6-Digit OTP Numeric Keypad):** All mobile inputs have $\ge 48\text{px}$ tap height. The 6-digit OTP input (`OtpCodeInput.jsx`) triggers the mobile numeric keypad (`inputMode="numeric"`), auto-advances on digit entry, and supports 1-tap clipboard paste from the **Mad Max Gym Transactional Mailer** email.
  * **AC-01.2 (Password Eye Toggle & Qualification Validation):** All password inputs on mobile include the interactive eye-icon toggle and enforce the 8-character + 1 uppercase + 1 lowercase + 1 special character rule with humanized inline errors (zero HTTP codes).
  * **AC-01.3 (Role-Adaptive Mobile Landing Redirect):**
    * `Administrator` & `Gym Owner` $\to$ Land on Mobile **Dashboard** tab.
    * `Front Desk Staff` $\to$ Lands on Mobile **Members** tab.
    * `Gym Member` $\to$ Lands on Mobile **Member Portal (`My Pass`)** tab.

---

### `US-MOB-02`: Gym Member Mobile App Experience (`My Pass`, `Scan Gym QR` Camera, `Plans` Request & `Profile`)

* **User Story:**  
  *As a Gym Member using the Ionic Mobile App, I want a dedicated 4-tab bottom navigation bar (`My Pass`, `Scan Gym QR`, `Plans`, `Profile`) so that I can display my personal Member QR Pass at the entrance, scan the establishment's Static Gym Venue QR Poster with my phone camera, request or renew membership plans, and track my remaining validity days on the go.*

* **Behavioral Acceptance Criteria (`US-MOB-02`):**
  * **AC-02.1 (Tab 1 — `My Pass` Hero Card):** Displays the member's formatted full name, `MEM-YYYY-XXXX`, user-friendly status badge (`Active`, `Pending Approval`, `Expiring Soon`, `Frozen`, `Expired`, `No Active Plan`), days remaining progress bar, and a high-contrast scannable SVG QR Code (`QrCodeSvg.jsx`) with [mad-max-logo.svg](file:///C:/Users/ETI/source/repos/Gym%20Membership%20Management%20System/docs/assets/mad-max-logo.svg) and [mad-max-badge.svg](file:///C:/Users/ETI/source/repos/Gym%20Membership%20Management%20System/docs/assets/mad-max-badge.svg).
  * **AC-02.2 (Tab 2 — `Scan Gym QR` Camera Self Check-In):** Opens the Capacitor/WebRTC rear camera viewfinder. Scanning the establishment's Static Gym Venue QR poster validates the member's active subscription against `/api/v1/attendance/scan-venue`, enforces the 5-minute duplicate scan cooldown, and renders an instant mobile confirmation card (`Access Granted`, `5-Min Cooldown Notice`, or `Denied` explanation).
  * **AC-02.3 (Tab 3 — `Plans` Catalog & `Pending Approval` Request Sheet):** Lists all active duration plans (*Day Access, Week Access, Month Access, 90-Days Access*, + custom active plans). Tapping `Request Plan` opens a mobile confirmation sheet that creates a `Pending Approval` request and notifies the Gym Owner.
  * **AC-02.4 (Tab 4 — `Profile & History`):** Shows chronological QR check-in history, subscription history, an `Edit My Profile` sheet (`First Name *`, `Middle Name`, `Last Name *`, `Mobile Phone *`, `Gender *`), and `Log Out`.

---

### `US-MOB-03`: Front-Desk Staff & Owner Mobile QR Scanner (`Direction 1: Scan Member QR`) & Quick Member Lookup

* **User Story:**  
  *As a Front Desk Staff member, Gym Owner, or Administrator using a mobile phone or tablet at the gym entrance, I want to open the `QR Scanner` tab to scan an arriving member's QR Pass with my device camera—or use the quick search bar fallback—and immediately see whether their membership is `Access Granted`, `Expiring Soon`, `Frozen`, `Pending Approval`, or `Expired`.*

* **Behavioral Acceptance Criteria (`US-MOB-03`):**
  * **AC-03.1 (Mobile Camera Member QR Scan & Instant Remediation):** Scanning a member's QR code calls `POST /api/v1/attendance/scan-member`, displays a high-contrast mobile feedback banner (`Access Granted`, `5-Minute Cooldown`, or `Denied`), and—if denied—provides a 1-tap remediation button (`Approve Pending Request`, `Unfreeze Membership`, or `Renew Plan`) right on the scanner screen.
  * **AC-03.2 (Mobile Attendance Ledger & Static Venue QR Viewer):** Includes a toggle to view today's mobile Attendance Ledger (with trailing `⋮` Kebab action sheet next to each member's **`Name`**) and a button to view/regenerate the Static Gym Venue QR code.

---

### `US-MOB-04`: Mobile Backoffice CRUD via Bottom Action Sheets (`⋮` Next to `Name`) & Slide-Up Sheet Modals (Including Step 2 Review & Confirm Before Activating)

* **User Story:**  
  *As a Front Desk Staff member, Gym Owner, or Administrator on mobile, I want every member, plan, and staff card to feature a trailing Kebab icon (`⋮`) next to the `Name` that opens a thumb-friendly Bottom Action Sheet (`IonActionSheet`), and I want all create/edit forms to open in full-height Slide-Up Sheet Modals (`IonModal`)—including the mandatory **Step 2: Review & Confirm Before Activating** view when adding a member.*

* **Behavioral Acceptance Criteria (`US-MOB-04`):**
  * **AC-04.1 (Trailing `⋮` Kebab Trigger Next to `Name` $\to$ Mobile Bottom Action Sheet):** On all mobile member cards, membership plan cards, attendance rows, and staff cards, the primary title is **`Name`** with the **`⋮` Kebab button** on its right edge. Tapping `⋮` slides up a mobile Bottom Action Sheet (`IonActionSheet`) with role-filtered actions.
  * **AC-04.2 (2-Step Mobile Add Member Sheet with Mandatory Review Before Activating — `UD-021`):** Tapping `+ Add Member` on mobile opens a full-height Slide-Up Sheet Modal (`IonModal`):
    * **Step 1 (`Details`):** Collects `First Name *`, `Middle Name (Optional)`, `Last Name *`, `Mobile Phone *`, `Gender *`, `Birth Date`, `Initial Membership Plan *`, and optional Portal Login (`Email *` + `Initial Password *` with eye toggle) $\to$ **`Proceed to Review →`**.
    * **Step 2 (`Review & Confirm Before Activating`):** Displays the full summary of Member Personal & Contact Details, Selected Plan, Validity Dates, and 12% BIR VAT Breakdown with **`← Back to Edit`** and **`Confirm & Activate Member`** buttons.
  * **AC-04.3 (Mobile Freeze Sheet with `freeze_reasons` Dropdown — `UD-019`):** Freezing a member on mobile uses the `freeze_reasons` reference dropdown (`Medical or Injury Recovery`, `Out-of-Town Travel / Vacation`, `Work or Academic Schedule`, `Personal or Family Emergency`, `Other Approved Hold`).

---

### `US-MOB-05`: Mobile Owner Analytics Dashboard, Top-Right Notification Bell Sheet & Mobile Settings

* **User Story:**  
  *As a Gym Owner or Administrator on mobile, I want to view the mobile Analytics Dashboard (KPI cards, Peak Check-In Hours chart, Plan Distribution, and Action Required cards), tap the top-right Notification Bell to open the slide-up Owner Notification Center, and access Gym Profile Settings (plus Admin-only Staff & Audit Logs) from the `More` menu.*

* **Behavioral Acceptance Criteria (`US-MOB-05`):**
  * **AC-05.1 (Mobile Owner Notification Bell & Slide-Up Sheet):** The top mobile header bar (`IonHeader`) displays the `NotificationBell` with live unread count (`tabular-nums`). Tapping it opens the slide-up Notification Center (`IonModal`) with category filter pills (`notification_types.description`), `Mark Read`, and `Mark All Read`.
  * **AC-05.2 (Zero Email SMTP Exposure on Mobile Settings — `UD-024`):** Mobile Settings exposes `Gym Profile & Static Venue QR` (for `Gym Owner` and `Administrator`) and `System Audit Logs` (for `Administrator` only), never exposing Email SMTP server settings.
