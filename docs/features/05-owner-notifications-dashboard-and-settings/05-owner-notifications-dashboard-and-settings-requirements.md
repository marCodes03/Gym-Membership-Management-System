# Feature 05 Requirements: Owner In-App Notification Center, Membership Analytics Dashboard & System Settings (`05-owner-notifications-dashboard-and-settings-requirements.md`)

> **Sprint / Module:** Sprint 5 — `05-owner-notifications-dashboard-and-settings`  
> **Companion Spec:** [`05-owner-notifications-dashboard-and-settings-specs.md`](./05-owner-notifications-dashboard-and-settings-specs.md)  
> **Interactive Prototype:** [`design/prototype.html`](./design/prototype.html)  
> **Platforms Covered:** Shared Express/PostgreSQL Backend (`backend/`), React 18 Web App (`frontend/`), and Ionic React Mobile App (`mobile/`)

---

## 1. Module Overview & Scope

This module delivers executive oversight, real-time/polled in-app notifications, and system configuration for **Mad Max Gym**:
1. **Owner In-App Notification Center (`NotificationBell` + 540px `NotificationDrawer` + Live Dashboard Feed — `UD-009`, `UD-023`):**
   * Delivers instant in-app notifications to the **Gym Owner** (and **Administrator**) across all four approved trigger categories (`notification_types` reference table), accessible from any backoffice screen via the top-right **Notification Bell (`NotificationBell`)** opening a 540px slide-in `NotificationDrawer`, as well as inside a live **Recent Notifications Panel** on `/dashboard`.
2. **Membership & Attendance Analytics Dashboard (`/dashboard`):**
   * Timeframe-filtered KPIs (`Today`, `Last 7 Days`, `This Month`, `All Time`), **Peak Check-In Hours Bar Chart (`6 AM – 10 PM`)**, **Active Plan Distribution Breakdown**, and an actionable **Expiring Soon ($\le 3$ Days) & Pending Plan Requests Table** with a first-column (`Name`) `⋮` Kebab dropdown menu (`UD-015`).
3. **Gym Profile, Static Venue QR & Admin-Only System Audit Logs (`/settings` — `UD-005`, `UD-023`, `UD-024`):**
   * **Gym Profile & Static Venue QR Tab:** Accessible to both **Gym Owner** and **Administrator** to configure Gym Name, Address, Contact Phone, Operating Hours, Expiring-Soon Alert Threshold (`3 Days`), and Static Gym Venue QR Poster controls.
   * **System Audit Logs Tab (`Administrator` Only):** Immutable audit trail of sensitive administrative actions.
   * **Security Mandate (`UD-024` — Never Expose Email SMTP Configuration):** Email SMTP server credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) are configured strictly in server-side environment variables (`backend/.env`) and are never exposed in any frontend UI, database table, or API endpoint.

### Key Product Rules Codified in Feature 05 (`UD-005`, `UD-009`, `UD-015`, `UD-016`, `UD-023`)
1. **Reference Table `code` vs. User-Friendly `description` (`UD-016`):**
   * `notification_types`:
     * `'NEW_REGISTRATION_OR_REQUEST'` $\to$ **`New Registration & Plan Request`**
     * `'SUBSCRIPTION_EXPIRY_ALERT'` $\to$ **`Expiring Soon & Expired Membership`**
     * `'ATTENDANCE_ALERT'` $\to$ **`QR Attendance & Denied Entry Alert`**
     * `'STAFF_ACTION_AUDIT'` $\to$ **`Front-Desk Staff Action`**
2. **First-Column (`Name`) Kebab Action Dropdown (`UD-015`):** Both the Dashboard's **Expiring Soon & Pending Requests Table** and the Settings **System Audit Logs Table** title their first column **`Name`** and place the **`⋮` Kebab icon button** at the trailing right edge of the `Name` cell.
3. **Zero HTTP Status Codes in UI Messages (`UD-016`):** All validation errors, banners, and toasts use clean humanized phrasing without `HTTP 400`, `HTTP 403`, or `HTTP 500`.

---

## 2. 4-Role Permission Matrix for Feature 05

| Capability / Screen / Action | `Administrator` (`ADMIN`) | `Gym Owner` (`OWNER`) | `Front Desk Staff` (`STAFF`) | `Gym Member` (`MEMBER`) |
| :--- | :---: | :---: | :---: | :---: |
| **Analytics Dashboard (`/dashboard`)** | **Yes (Full)** | **Yes (Full)** | No (Redirected to `/members`) | No (Redirected to `/member-portal`) |
| **In-App Notification Bell & 540px `NotificationDrawer`** | **Yes (Views All Alerts)** | **Yes (Primary Recipient)** | Pending Requests Count Badge Only | Own Membership Alerts in Portal |
| **Dashboard Expiring Soon & Pending Requests Kebab Actions** | **Yes** | **Yes** | N/A (Handled in `/members`) | No |
| **Settings — Tab 1: Gym Profile & Static Venue QR (`/settings`)** | **Yes (Full Edit)** | **Yes (Full Edit)** | No (Redirected to `/members`) | No |
| **Settings — Tab 2: System Audit Logs** | **Yes (Full View)** | **No (Admin Only)** | No | No |

---

## 3. User Stories, Field Validations, States & Acceptance Criteria

---

### `US-DASH-01`: Owner In-App Notification Center (Global `NotificationBell` + 540px `NotificationDrawer` + Live Dashboard Feed)

* **User Story:**  
  *As a Gym Owner (or Administrator), I want to receive in-app notifications via both a global top-right Notification Bell (opening a 540px slide-in `NotificationDrawer`) and a live Recent Notifications panel on my Dashboard—covering new member registrations & pending plan requests, expiring/expired memberships, QR attendance & denied entry alerts, and front-desk staff actions—so that I never miss an important event in my gym.*

* **Components & Drawers Involved:**
  * **Header Control:** `NotificationBell` (Top-right header button displaying unread count badge in `tabular-nums`, e.g., `4 Unread`).
  * **Slide-In Drawer:** `NotificationDrawer` (`max-w-[540px]` right slide-in drawer with category filter pills: `All`, `Unread`, `New Registration & Plan Request`, `Expiring Soon & Expired Membership`, `QR Attendance & Denied Entry Alert`, `Front-Desk Staff Action`).
  * **Dashboard Panel:** `RecentNotificationsCard` embedded on `/dashboard`.

* **Behavioral Acceptance Criteria (`US-DASH-01`):**
  * **AC-01.1 (User-Friendly Category Badges):** Every notification displays the user-friendly `notification_types.description` badge, a humanized title and message (with formatted member full name and `MEM-YYYY-XXXX`), relative timestamp (`2 mins ago`), unread blue indicator dot, and a 1-click contextual action button (`Review & Approve Request`, `Renew Member`, `View Attendance Log`).
  * **AC-01.2 (Mark as Read & Mark All as Read):** Clicking an individual notification or its `Mark Read` button marks `is_read = true` (`read_at = NOW()`) and decrements the unread counter in real time. Clicking `Mark All as Read` marks all unread notifications for that recipient as read.

---

### `US-DASH-02`: Timeframe-Filtered Membership & Two-Way QR Attendance Analytics Dashboard (`/dashboard`)

* **User Story:**  
  *As a Gym Owner or Administrator, I want to filter my Analytics Dashboard by `Today`, `Last 7 Days`, `This Month`, or `All Time`—viewing KPI cards, a Peak Check-In Hours bar chart (`6 AM – 10 PM`), and an Active Plan Distribution breakdown—so that I can monitor gym traffic, membership growth, and plan popularity.*

* **Pages & Components Involved:**
  * **Page:** `DashboardPage` (`/dashboard`) inside the Backoffice `AppShell` (`Dashboard` active in the left sidebar).
  * **Timeframe Filter Pills:** `Today`, `Last 7 Days`, `This Month`, `All Time`.
  * **4 KPI Summary Cards:**
    1. **Active Memberships** (count + breakdown of new enrollments in selected period).
    2. **Pending Plan Requests** (count of `Pending Approval` requests awaiting front-desk activation).
    3. **Total QR Check-Ins** (total check-ins in period + split between `Self Check-In (Scanned Gym QR)` vs. `Scanned by Staff / Lookup`).
    4. **Expiring Soon ($\le 3$ Days) & Frozen** (count of memberships requiring renewal attention).
  * **Charts:**
    * **Peak Check-In Hours Chart (`6 AM – 10 PM`):** Bar chart in Royal Blue (`#2563EB`) and Gunmetal Gray showing hourly gym traffic.
    * **Membership Plan Distribution Card:** Horizontal progress bars showing subscriber distribution across *Month Access*, *90-Days Access*, *Week Access*, *Day Access*, and custom plans.

* **Behavioral Acceptance Criteria (`US-DASH-02`):**
  * **AC-02.1 (Shimmer Skeletons & Dynamic Period Refresh):** Switching between `Today`, `Last 7 Days`, `This Month`, and `All Time` renders metallic shimmer skeleton placeholders while loading and updates all KPI cards and charts without a full page reload.

---

### `US-DASH-03`: Dashboard Action Table ("Pending Plan Requests & Expiring Soon Memberships") with First-Column (`Name`) Kebab Dropdown

* **User Story:**  
  *As a Gym Owner or Administrator, I want an actionable table on the Dashboard listing all members with a `Pending Approval` plan request or an `Expiring Soon` ($\le 3$ days remaining) subscription—with a first-column (`Name`) Kebab dropdown (`⋮`)—so that I can approve requests or renew expiring members directly from the Dashboard.*

* **Behavioral Acceptance Criteria (`US-DASH-03`):**
  * **AC-03.1 (First-Column `Name` Header & Kebab Dropdown — `UD-015`):** The first column header is **`Name`**, displaying the formatted full name (`{first_name} {middle_name?} {last_name}`) and `MEM-YYYY-XXXX`, with the **`⋮` Kebab icon button** at the trailing right edge of the `Name` cell.
  * **AC-03.2 (Context-Aware Kebab Actions):** Clicking `⋮` opens a floating dropdown menu with:
    * `Approve Pending Request` *(opens `ApproveRequestModal` for `Pending Approval` rows)*
    * `Renew Membership Plan` *(opens 540px `SubscriptionDrawer` with date-stacking for `Expiring Soon` rows)*
    * `View Member QR Pass` *(opens `MemberPassModal`)*
    * `View Member Profile`

---

### `US-DASH-04`: Gym Profile & Static Gym Venue QR Settings (`/settings` — Tab 1, Accessible to `Gym Owner` & `Administrator`)

* **User Story:**  
  *As a Gym Owner or Administrator, I want to configure the gym's profile details (gym name, address, contact phone, operating hours, and expiring-soon alert threshold) and manage/print/regenerate the Static Gym Venue QR Poster from the Settings screen.*

* **Field Validation Rules (`Gym Profile Settings` — Zero HTTP Codes per `UD-016`):**
  | Field | Type | Constraints & Validation Rules | Exact Humanized Validation Error Message |
  | :--- | :--- | :--- | :--- |
  | `gym_name` | `string` | **Required.** Trimmed length `2–100` characters. | *"Gym name is required and must be between 2 and 100 characters."* |
  | `contact_phone` | `string` | **Required.** Valid PH phone/mobile (`7–15` characters). | *"Please enter a valid gym contact phone number."* |
  | `address` | `string` | **Required.** Trimmed length `5–200` characters. | *"Gym address must be between 5 and 200 characters."* |
  | `expiring_soon_days` | `integer` | **Required.** Whole integer between `1` and `14` days (default `3`). | *"Expiring soon alert threshold must be between 1 and 14 days."* |

* **Behavioral Acceptance Criteria (`US-DASH-04`):**
  * **AC-04.1 (Gym Profile Save & Venue QR Controls):** Both `Gym Owner` and `Administrator` can update Gym Profile fields and click `View / Print Venue QR Poster` or `Regenerate Venue QR Token`. Saving displays a top-right success toast: *"Gym profile settings updated successfully."*

---

### `US-DASH-05`: Administrator-Only System Audit Logs (`/settings` — Tab 2) & Server-Side `.env` Security Boundary

* **User Story:**  
  *As an Administrator, I want exclusive access to inspect the immutable System Audit Logs on `/settings`—while ensuring low-level infrastructure secrets like Email SMTP server credentials remain strictly inside server-side `.env` files and are never exposed in the UI.*

* **Behavioral Acceptance Criteria (`US-DASH-05`):**
  * **AC-05.1 (Zero UI/API Exposure of Email SMTP Credentials — `UD-024`):** Email SMTP server configuration (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) is read strictly from server-side environment variables (`backend/.env`) by `email.service.js` and is never rendered in `/settings`, stored in `gym_settings`, or returned by any API endpoint.
  * **AC-05.2 (`Administrator` vs. `Gym Owner` Separation on `/settings`):**
    * When logged in as `Administrator`, both tabs on `/settings` (`1. Gym Profile & Static Venue QR` and `2. System Audit Logs`) are fully accessible.
    * When logged in as `Gym Owner`, `Tab 1 (Gym Profile & Static Venue QR)` is fully editable, while clicking `Tab 2 (System Audit Logs)` displays a clear protection notice: *"Administrator Only — System-wide security audit logs are restricted to the Administrator."*
  * **AC-05.3 (System Audit Logs with First-Column `Name` Kebab Dropdown):** `Tab 2 (System Audit Logs)` renders an immutable table of administrative events with the first column titled **`Name`** (Actor full name + role description) and a trailing **`⋮` Kebab icon** (`View Audit Details`) at the right edge of the `Name` cell.
