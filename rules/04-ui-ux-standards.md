# Rule 04: UI/UX, Design System, Dual-Platform Ergonomics & Component Reusability

> **Mandatory Reference:** This document codifies the UI/UX design patterns, role-specific layouts (Backoffice vs. Member Portal), two-way QR attendance ergonomics, Owner notification center, and reusable component standards across Web (`frontend/`) and Ionic Mobile (`mobile/`).

---

## 1. Role-Adaptive Layout Architecture (Backoffice vs. Member Portal)

### 1.1. Backoffice Shell (`ADMIN`, `OWNER`, `STAFF`)
* **Persistent Collapsible Navigation Sidebar (Web `AppShell`):**
  * **230px Full Sidebar $\leftrightarrow$ 64px Icon Rail:** Collapsible Obsidian Black (`#0B0D11`) sidebar with clear, user-friendly menu labels (`Dashboard`, `Members`, `Membership Plans`, `Attendance`, `Staff Management`, `Settings` — never include developer route paths like `(/staff)` or jargon like `RBAC` / `Two-Way QR` in menu items).
  * **Persistent Minimized State:** Store collapsed state in `localStorage` (`mm_sidebar_collapsed`). Clicking an icon while minimized navigates directly to the target screen **without** auto-expanding the sidebar rail.
  * **Hover Tooltips:** When collapsed to the 64px icon rail, display instantaneous hover tooltips showing the page title.
* **Reference Table Display & Humanized Error Messages (`UD-016`):**
  * **Display `description`, Use `code` for Logic:** Always display the reference table's human-readable `description` (e.g., `Administrator`, `Gym Owner`, `Front Desk Staff`, `Gym Member`) in dropdowns, badges, and tables—never show raw uppercase codes (`ADMIN`, `STAFF`) or internal permission notes (`Semi-Access`, `Almost Full Access`).
  * **Zero HTTP Status Codes in UI Messages:** Never include `HTTP 400`, `HTTP 401`, `HTTP 403`, `HTTP 404`, `HTTP 409`, or `HTTP 429` inside user-facing error banners, toasts, or inline messages.
* **Owner In-App Notification Bell & Panel (`NotificationBell`):**
  * Located in the top header bar for `OWNER` (and `ADMIN`) on both Web and Ionic Mobile.
  * Displays an unread badge counter (`tabular-nums`) and opens an interactive notification feed categorizing:
    1. **New Member Registrations & Pending Plan Requests** (with 1-click navigation to approve/activate)
    2. **Expiring Soon ($\le 3$ days) & Expired Subscriptions**
    3. **Attendance Alerts** (Member Gym-QR check-ins & Denied Entry attempts)
    4. **Staff Actions Audit** (Staff activations, renewals, freezes, unfreezes, cancellations)
  * Includes `"Mark as Read"` and `"Mark All as Read"` actions.

### 1.2. Dedicated Member Landing Page & Portal (`MEMBER` Role + Public `/register`)
* **Public Registration (`/register`) & OTP Verification Screen:**
  * Accessible outside the backoffice system with a clean **Mad Max Gym** branded registration card, field validation, and an interactive **6-Digit OTP Input Grid** with countdown timer and `"Resend OTP"` button.
* **Dedicated Member Landing Page (`/member-portal` on Web & Ionic Mobile):**
  * Members never see the staff backoffice table layout. Instead, they land on an athletic, mobile-first **Member Portal** featuring:
    1. **My Digital Member QR Pass Card:** High-contrast scannable SVG QR code (`MEM-YYYY-XXXX`) with current subscription status badge (`ACTIVE`, `PENDING`, `FROZEN`, `EXPIRED`, `NO_PLAN`) and days/sessions remaining countdown.
    2. **"Scan Gym QR" Attendance Button & Camera Scanner:** Launches the device camera (`QrCameraScanner`) so the member can scan the establishment's **Static Gym Venue QR Poster** upon entering to record attendance immediately.
    3. **Membership Plans & Renewal Request Section:** Browse dynamic plans (*Day Access, Week Access, Month Access, 90-Days Access*, plus any custom plans added by Owner/Admin) and submit a 1-tap **Request / Renew Plan** (`PENDING` status, notifying Owner/Staff).
    4. **My Attendance & Subscription History:** Chronological log of past gym check-ins and plan enrollments.

### 1.3. Ionic React Mobile App (`mobile/`) Full 4-Role Parity
* Built with `@ionic/react` (`IonApp`, `IonPage`, `IonHeader`, `IonContent`, `IonTabs` / `IonMenu`, `IonModal`) styled with the **Mad Max Gym** Obsidian Black, Gunmetal Gray, Royal Blue, and Silver Gray palette.
* Provides full role parity for `ADMIN`, `OWNER`, `STAFF`, and `MEMBER` while sharing API services, hooks, validation logic, and QR utilities with `frontend/`.

---

## 2. Drawers, Modals & Reusable Component Ergonomics

### 2.1. Slide-In Drawers for All Backoffice CRUD Forms
* **Standardized Right Drawers (`max-w-[540px]`):** All create and edit forms (*Add/Edit Member, Enroll/Approve/Renew Subscription, Create/Edit Membership Plan, Add/Edit Staff or Owner*) must use the reusable right slide-in `Drawer` (`px-7 py-5`) with a backdrop overlay.
* **Context Subtitles:** Every drawer header must include a concise title and a descriptive purpose subtitle underneath.
* **Unsaved Changes Guard:** Closing a dirty CRUD drawer (via backdrop click, `Esc`, or Cancel button) must trigger a confirmation guard modal (`DirtyGuardModal`) warning the user before discarding unsaved input.

### 2.2. Centered Modals for High-Focus Actions
* Reserve centered `Modal` dialogs for high-focus workflows:
  * **Dual-Way QR Attendance Modals:**
    * **Staff QR Scanner Modal (`StaffQrScannerModal`):** Camera + manual code lookup to scan an arriving member's QR code.
    * **Static Gym Venue QR Poster Modal (`GymVenueQrModal`):** Displays the printable **Mad Max Gym Official Entrance QR Poster** (which members scan with their phones) and allows `OWNER`/`ADMIN` to print or regenerate the venue token if needed.
    * **Member Pass Modal (`MemberPassModal`):** Printable/downloadable Member QR Pass Card.
  * **Subscription Lifecycle Confirmations:** Approve Pending Plan Request, Freeze/Unfreeze Membership, Cancel Subscription, Reset Password.

### 2.3. Data Table & Action Ergonomics
* **In-Column Kebab Action Menus (`⋮`) After the First Column:** Place the hover-highlighted kebab menu button (`KebabMenu` — `⋮`) at the trailing right edge of the **first data column** (e.g., inside the `Name` column) rather than at the far right of the table or in an empty dedicated "Actions" column. Clicking `⋮` opens a floating dropdown menu of row actions (`Edit Details`, `Reset Password`, `Deactivate / Activate`, etc.).
* **Clean `Name` Column Header:** Even though forms store `first_name`, `middle_name`, and `last_name` separately, data table headers must display **`Name`** and render the clean formatted full name (`{first_name} {middle_name?} {last_name}`).
* **Tactile Shimmer Skeleton Loaders:** Never display raw `"Loading..."` text. All data tables, KPI cards, and member portals must render smooth shimmer skeleton placeholders while awaiting API responses.

---

## 3. Brand Identity, Visual Polish, Icons & Localization (`Mad Max Gym`)
* **Official Gym Brand & Color Palette (`Mad Max Gym` — [`brand.md`](../brand.md)):**
  * **Obsidian Black (`#0B0D11` / `#111827`):** Collapsible sidebar chassis, Member QR card header, modal headers, and high-contrast headings.
  * **Gunmetal Gray (`#374151`):** Elevated secondary surfaces, neutral controls, table headers, and structural borders.
  * **Royal Blue (`#2563EB` / `#1D4ED8` / `#DBEAFE`):** Primary tactile CTA buttons (`Scan QR`, `+ New Member`, `Request Plan`, `Approve & Activate`), active navigation accents, focus rings, and QR frame highlights.
  * **Silver Gray (`#9CA3AF` / `#E5E7EB` / `#F3F4F6`):** Metallic chrome subtext, subtle card borders, backoffice canvas surface, and shimmer skeleton placeholders.
* **Zero Emojis in UI:** Never use raw emoji characters in production UI components. Use the reusable zero-dependency flat SVG icon component (`SvgIcon`) with consistent `stroke-width="1.8"`.
* **Typography & Currency:**
  * Primary UI Font: *Inter*.
  * Numeric / Monospace Font: *Geist Mono* or *Roboto Mono* (`tabular-nums`) for all currency amounts, membership IDs (`MEM-YYYY-XXXX`), 6-digit OTP inputs, timestamps, and remaining day counters.
  * Currency: Philippine Peso (`₱`) formatted to 2 decimal places (`₱1,500.00`).
