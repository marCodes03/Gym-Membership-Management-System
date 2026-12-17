# Feature 04 Requirements: Two-Way QR Attendance System (`04-two-way-qr-attendance-requirements.md`)

> **Sprint / Module:** Sprint 4 — `04-two-way-qr-attendance`  
> **Companion Spec:** [`04-two-way-qr-attendance-specs.md`](./04-two-way-qr-attendance-specs.md)  
> **Interactive Prototype:** [`design/prototype.html`](./design/prototype.html)  
> **Platforms Covered:** Shared Express/PostgreSQL Backend (`backend/`), React 18 Web App (`frontend/`), and Ionic React Mobile App (`mobile/`)

---

## 1. Module Overview & Scope

This module delivers **Two-Way QR Attendance** for **Mad Max Gym**, supporting two symmetric check-in directions backed by a single ACID transactional verification engine:
1. **Direction 1 — Gym Scans Member (`Scanned by Staff (Member QR)` + `Front-Desk Lookup` Fallback):**
   * Each member has a personal generated **Member QR Code** (`MEM-YYYY-XXXX` / `qr_token`) displayed on their Member Portal (`/member-portal` via `MemberPassModal`) and printable as an official **Mad Max Gym Member QR Pass Card** with the `mad-max-badge.svg` seal.
   * When the member enters the establishment, `Front Desk Staff`, `Gym Owner`, or `Administrator` scans the member's QR code via camera or barcode scanner on the **Attendance (`/attendance`)** workspace—or uses the **Quick Front-Desk Search / Manual Lookup** bar (`Name`, `Phone`, or `MEM-YYYY-XXXX`) if the member's phone battery died.
2. **Direction 2 — Member Scans Gym (`Self Check-In (Scanned Gym QR)`):**
   * The establishment displays a printable **Static Gym Venue QR Code Poster** (`GYM-VENUE-QR-<token>`) at the entrance/front desk (`GymVenueQrModal`), which `Administrator` and `Gym Owner` can print (`@media print`) or regenerate if ever leaked (`RegenerateVenueQrModal`).
   * Upon entering the gym, a logged-in `Gym Member` opens their Member Portal (`/member-portal` on Web or Ionic Mobile), taps **`Scan Gym Venue QR`**, scans the static venue poster with their phone camera, and records their own attendance immediately.

### Key Product Rules Codified in Feature 04 (`UD-007`, `UD-009`, `UD-014` to `UD-022`)
1. **Reference Tables (`code` for Logic, User-Friendly `description` for UI Display — `UD-016`):**
   * `attendance_scan_modes`:
     * `'STAFF_SCANNED_MEMBER'` $\to$ **`Scanned by Staff (Member QR)`**
     * `'MEMBER_SCANNED_GYM'` $\to$ **`Self Check-In (Scanned Gym QR)`**
     * `'STAFF_MANUAL_LOOKUP'` $\to$ **`Front-Desk Lookup`**
   * `attendance_statuses`:
     * `'GRANTED'` $\to$ **`Access Granted`**
     * `'DENIED_EXPIRED'` $\to$ **`Denied — Membership Expired`**
     * `'DENIED_FROZEN'` $\to$ **`Denied — Membership Frozen`**
     * `'DENIED_PENDING'` $\to$ **`Denied — Pending Front-Desk Approval`**
     * `'DENIED_NO_PLAN'` $\to$ **`Denied — No Active Plan`**
2. **ACID Active-Plan Verification & 5-Minute Duplicate Scan Cooldown (`ADR-010`):**
   * Every check-in locks the member's latest subscription (`FOR UPDATE`), verifies `status_code = 'ACTIVE'` and `end_date >= CURRENT_DATE`, and checks for an existing `'GRANTED'` attendance record within the last **5 minutes**.
   * If a duplicate scan occurs within 5 minutes, no second row is inserted and a friendly cooldown warning banner/toast displays: *"Already checked in at {HH:MM AM/PM} today! Enjoy your workout, {first_name}."*
   * If the member's subscription is `Expired`, `Frozen`, `Pending Approval`, or `No Active Plan`, the system records the denied attempt in `attendance_logs`, shows a high-contrast denied banner with 1-click remediation (`Renew Plan`, `Approve Request`, or `Unfreeze`), and dispatches an **Owner In-App Notification** (`ATTENDANCE_ALERT`).
3. **First-Column (`Name`) Kebab Action Dropdown (`UD-015`):** In the Attendance Ledger table on `/attendance`, the first column header is **`Name`**, and the **`⋮` Kebab icon button** is positioned at the trailing right edge of the `Name` cell.
4. **Zero HTTP Status Codes in UI Messages (`UD-016`):** All validation errors, banners, and toasts use clean humanized phrasing without `HTTP 400`, `HTTP 403`, or `HTTP 404`.

---

## 2. 4-Role Permission Matrix for Feature 04

| Capability / Screen / Action | `Administrator` (`ADMIN`) | `Gym Owner` (`OWNER`) | `Front Desk Staff` (`STAFF`) | `Gym Member` (`MEMBER`) |
| :--- | :---: | :---: | :---: | :---: |
| **Backoffice Attendance & QR Scanner Workspace (`/attendance`)** | **Yes** | **Yes** | **Yes** | No (Redirected to `/member-portal`) |
| **Direction 1: Scan Member QR Code / Manual Lookup Check-In** | **Yes** | **Yes** | **Yes** | No |
| **View & Print Static Gym Venue QR Poster (`GymVenueQrModal`)** | **Yes** | **Yes** | **Yes** | No (Scans the printed poster) |
| **Regenerate Static Gym Venue QR Token (`RegenerateVenueQrModal`)** | **Yes** | **Yes** | **No (Hidden & Blocked)** | No |
| **Display & Print Personal Member QR Pass (`MemberPassModal`)** | **Yes (Any Member)** | **Yes (Any Member)** | **Yes (Any Member)** | **Yes (Own QR Pass Only)** |
| **Direction 2: Scan Static Gym Venue QR from Phone (`MemberQrScannerModal`)** | N/A | N/A | N/A | **Yes (Logs Self Check-In)** |
| **View Personal Attendance History in Member Portal** | N/A | N/A | N/A | **Yes (Own History Only)** |

---

## 3. User Stories, Field Validations, States & Acceptance Criteria

---

### `US-ATT-01`: Direction 1 — Staff Scans Member QR Code & Front-Desk Manual Lookup Fallback (`/attendance`)

* **User Story:**  
  *As a Front Desk Staff member, Gym Owner, or Administrator, I want to scan an arriving member's personal QR code using a camera or barcode scanner—or look them up by Name, Mobile Phone, or Member ID (`MEM-YYYY-XXXX`) if their phone battery died—so that their active membership is verified and attendance is logged in under 2 seconds.*

* **Pages, Modals & Components Involved:**
  * **Page:** `AttendancePage` (`/attendance`) inside the Backoffice `AppShell` (`Attendance` active in the left sidebar).
  * **Top Check-In Terminal Split Card:**
    * **Left Panel (`Scan Member QR Code`):** Interactive camera QR scanner (`StaffQrScannerModal` / live viewfinder) + auto-focused QR / `MEM-YYYY-XXXX` input field.
    * **Right Panel (`Quick Front-Desk Member Lookup`):** Instant debounced search by `Name`, `MEM-YYYY-XXXX`, or `Phone` with a 1-click **`Check In`** button (or quick remediation button: `Approve Request`, `Unfreeze`, `Renew Plan`).
  * **Live Scan Result Banner (`4-Second Auto-Reset Feedback Card`):**
    * **Emerald Banner (`Access Granted`):** *"Access Granted — Welcome back to Mad Max Gym, {Full Name}! ({Plan Name} • {X} Days Left)"*
    * **Amber Banner (`5-Minute Duplicate Scan Cooldown`):** *"Already Checked In — {Full Name} already signed in today at {HH:MM AM/PM}. No duplicate entry recorded."*
    * **Amber Banner (`Denied — Membership Frozen`):** *"Access Paused — {Full Name}'s membership is currently Frozen ({Freeze Reason})."* + **`Unfreeze Now`** button.
    * **Blue/Amber Banner (`Denied — Pending Front-Desk Approval`):** *"Pending Payment Approval — {Full Name} requested '{Plan Name}' (₱{Price})."* + **`Approve & Activate Now`** button.
    * **Rose Banner (`Denied — Membership Expired` / `Denied — No Active Plan`):** *"Access Denied — {Full Name}'s membership expired on {End Date}."* + **`Renew Membership Now`** button.

* **Field Validation Rules (`Attendance Check-In` — Zero HTTP Codes per `UD-016`):**
  | Field | Type | Constraints & Validation Rules | Exact Humanized Validation Error Message |
  | :--- | :--- | :--- | :--- |
  | `qr_or_code` | `string` | **Required for Scan/Code Input.** Matches `MEM-YYYY-XXXX`, 4-digit member suffix (`0001`), `qr_token`, or normalized PH phone (`0917...`). | *"Please scan a valid Member QR code or enter a Member ID / phone number."* / *"No member found matching '{input}'. Please check the code or search by name."* |

* **Behavioral Acceptance Criteria (`US-ATT-01`):**
  * **AC-01.1 (ACID Active-Plan Validation):** When Staff scans a Member QR or clicks `Check In` from the manual lookup list, the backend locks the member's latest subscription (`FOR UPDATE`), evaluates `status_code` and `end_date >= CURRENT_DATE`, inserts an `attendance_logs` row with `scan_mode_code = 'STAFF_SCANNED_MEMBER'` (or `'STAFF_MANUAL_LOOKUP'`), and increments `members.total_visits` by `1` if `status_code = 'GRANTED'`.
  * **AC-01.2 (5-Minute Duplicate Cooldown Protection):** If the member already has a `'GRANTED'` check-in within the last 5 minutes, the system returns `cooldown_active = true` with the original `checked_in_at` timestamp and displays the amber duplicate-scan warning banner without inserting a second row.

---

### `US-ATT-02`: Direction 2 — Member Scans Static Gym Venue QR Poster from Member Portal (`/member-portal`)

* **User Story:**  
  *As a logged-in Gym Member arriving at the establishment, I want to tap "Scan Gym Venue QR" on my Member Portal (Web or Ionic Mobile) and scan the gym's printed Static Venue QR Poster with my phone camera so that my attendance is recorded immediately and confirmed on my screen.*

* **Pages & Modals Involved:**
  * **Page:** `MemberPortalPage` (`/member-portal`)
  * **Modal:** `MemberQrScannerModal` (Camera viewfinder modal with instant scan feedback card: `Access Granted`, `5-Minute Cooldown Notice`, or `Access Denied — Expired / Frozen / Pending`).
  * **Modal:** `MemberPassModal` (Displays the member's own high-contrast SVG QR code `MEM-YYYY-XXXX` with `mad-max-badge.svg` seal for Staff to scan, plus `@media print` support).

* **Field Validation Rules (`Member Scans Gym QR`):**
  | Field | Type | Constraints & Validation Rules | Exact Humanized Validation Error Message |
  | :--- | :--- | :--- | :--- |
  | `venue_qr_token` | `string` | **Required.** Must match the currently active `venue_qr_token` stored in `gym_settings`. | *"Invalid or outdated Gym Venue QR code. Please scan the official QR poster at the front desk."* |

* **Behavioral Acceptance Criteria (`US-ATT-02`):**
  * **AC-02.1 (Venue Token & Active Subscription Validation):** Scanning the valid Static Gym Venue QR poster executes the same ACID check-in transaction with `scan_mode_code = 'MEMBER_SCANNED_GYM'`.
  * **AC-02.2 (Immediate Member Feedback & Owner Notification):**
    * If the member has an `'ACTIVE'` subscription (`end_date >= CURRENT_DATE`), displays an emerald confirmation card inside the Member Portal (*"Check-In Confirmed at {HH:MM AM/PM}! You have {X} days remaining on your {Plan Name}."*) and updates the member's attendance history list.
    * If the member's subscription is `'EXPIRED'`, `'FROZEN'`, `'PENDING'`, or missing, logs the denied attempt in `attendance_logs`, shows a clear humanized explanation directing them to the front desk, and dispatches an **Owner In-App Notification** (`ATTENDANCE_ALERT`).

---

### `US-ATT-03`: Printable Static Gym Venue QR Poster (`GymVenueQrModal`) & Owner/Admin Token Regeneration (`RegenerateVenueQrModal`)

* **User Story:**  
  *As a Gym Owner, Administrator, or Front Desk Staff member, I want to view and print the official Static Gym Venue QR Poster to display at the entrance—and as a Gym Owner or Administrator, I want the ability to regenerate the venue QR token if a photo of the poster is ever shared outside the gym—so that self-check-in remains secure.*

* **Modals Involved:**
  * **`GymVenueQrModal`:** Displays the printable **Mad Max Gym — Official Self Check-In QR Poster** featuring `mad-max-logo.svg`, `mad-max-badge.svg`, a large high-contrast SVG QR code encoding the active `venue_qr_token`, 3-step member scan instructions, a **`Print Venue QR Poster`** button (`@media print` isolation), and (for `Administrator` and `Gym Owner` only) a **`Regenerate Venue QR`** button.
  * **`RegenerateVenueQrModal` (`Administrator` & `Gym Owner` only):** Warning confirmation modal before rotating `venue_qr_token`.

* **UI States Matrix (`US-ATT-03`):**
  * **Warning Modal (`RegenerateVenueQrModal`):** *"Regenerating the Static Gym Venue QR Code will immediately invalidate the currently printed entrance poster. Members scanning old photos or the previous printout will be blocked until you print the new poster. Do you want to proceed?"*
  * **Error State (Outdated Venue QR Scanned by Member):** *"Invalid or outdated Gym Venue QR code. Please scan the official QR poster at the front desk."*
  * **Error State (Staff Attempting Regeneration):** *"Only a Gym Owner or Administrator can regenerate the Gym Venue QR code."*
  * **Success Toast:** *"New Gym Venue QR code generated! Please print the updated entrance poster."*

* **Behavioral Acceptance Criteria (`US-ATT-03`):**
  * **AC-03.1 (`@media print` Poster Isolation):** Clicking `Print Venue QR Poster` inside `GymVenueQrModal` prints a clean, single-page entrance poster isolating the **Mad Max Gym** logo, official badge seal, large scannable SVG QR code, and scan instructions without any backoffice navigation chrome.
  * **AC-03.2 (Role-Guarded Token Rotation):** Clicking `Regenerate Venue QR` (visible only to `Administrator` and `Gym Owner`) and confirming in `RegenerateVenueQrModal` atomically rotates `gym_settings.venue_qr_token`, logs an entry in `audit_logs`, and invalidates all previous venue QR codes immediately.

---

### `US-ATT-04`: Live Attendance Usage Ledger (`/attendance`) with Date/Status/Mode Filters & First-Column (`Name`) Kebab Dropdown

* **User Story:**  
  *As an Administrator, Gym Owner, or Front Desk Staff member, I want to view and filter the chronological attendance ledger by date range (`Today`, `Last 7 Days`, `This Month`), scan mode (`All Modes`, `Scanned by Staff`, `Self Check-In`, `Front-Desk Lookup`), and status (`All Statuses`, `Access Granted`, `Denied Attempts`)—with a first-column (`Name`) Kebab dropdown (`⋮`)—so that I can audit gym traffic and resolve denied check-ins immediately.*

* **Pages & Components Involved:**
  * **KPI Summary Strip on `/attendance`:** 4 cards (*Today's Check-Ins*, *Self Check-Ins (Gym QR)*, *Staff Scans (Member QR)*, *Denied Entry Attempts Today*).
  * **Attendance Ledger Table Columns (`UD-015` & `UD-016`):**
    1. **`Name`** — Formatted full name (`{first_name} {middle_name?} {last_name}`) + monospace `MEM-YYYY-XXXX`, with the **`⋮` Kebab icon button** at the trailing right edge of the `Name` cell containing:
       * `View Member QR Pass` *(opens `MemberPassModal`)*
       * `Enroll / Renew Plan` *(if row was `Denied — Membership Expired` or `Denied — No Active Plan`)*
       * `Approve Pending Request` *(if row was `Denied — Pending Front-Desk Approval`)*
       * `Unfreeze Membership` *(if row was `Denied — Membership Frozen`)*
       * `View Member Details`
    2. **`Check-In Time`** — Formatted timestamp (`Today, 10:14:22 AM` in `tabular-nums`).
    3. **`Scan Mode`** — User-friendly `attendance_scan_modes.description` badge (`Scanned by Staff (Member QR)`, `Self Check-In (Scanned Gym QR)`, `Front-Desk Lookup`).
    4. **`Plan Snapshot & Validity`** — Plan name at check-in (`Month Access • 24 Days Left` or reason for denial).
    5. **`Status`** — User-friendly `attendance_statuses.description` pill (`Access Granted`, `Denied — Membership Expired`, `Denied — Membership Frozen`, `Denied — Pending Front-Desk Approval`, `Denied — No Active Plan`).

* **Behavioral Acceptance Criteria (`US-ATT-04`):**
  * **AC-04.1 (First-Column `Name` Kebab Dropdown):** Every row in the Attendance Ledger places the `⋮` Kebab icon at the trailing right edge of the **`Name`** cell. Clicking `⋮` opens a floating dropdown menu with context-aware actions.
  * **AC-04.2 (Immutable Audit Trail):** Both granted and denied scan attempts are persisted in `attendance_logs` so the Gym Owner and Front Desk Staff have a complete record of everyone who entered or attempted to enter the establishment.

---

### `US-ATT-05`: Printable Member QR Pass Card (`MemberPassModal`) & Member Portal Attendance History

* **User Story:**  
  *As a Gym Member or backoffice team member, I want to view and print an official Mad Max Gym Member QR Pass Card (`MEM-YYYY-XXXX`) and allow the member to inspect their personal check-in history inside the Member Portal.*

* **Modals Involved:**
  * `MemberPassModal`: Displays the branded Obsidian Black & Royal Blue **Mad Max Gym Official Member Pass** with `mad-max-logo.svg`, `mad-max-badge.svg` verification seal, member's full name, `MEM-YYYY-XXXX`, current plan status badge, scannable ISO/IEC 18004 SVG QR code, and `Print Member Pass` button (`@media print` isolation).
