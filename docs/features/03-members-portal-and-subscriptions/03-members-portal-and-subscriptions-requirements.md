# Feature 03 Requirements: Member Directory, Dedicated Member Landing Portal & Subscription Lifecycle (`03-members-portal-and-subscriptions-requirements.md`)

> **Sprint / Module:** Sprint 3 — `03-members-portal-and-subscriptions`  
> **Companion Spec:** [`03-members-portal-and-subscriptions-specs.md`](./03-members-portal-and-subscriptions-specs.md)  
> **Interactive Prototype:** [`design/prototype.html`](./design/prototype.html)  
> **Platforms Covered:** Shared Express/PostgreSQL Backend (`backend/`), React 18 Web App (`frontend/`), and Ionic React Mobile App (`mobile/`)

---

## 1. Module Overview & Scope

This module delivers two tightly synchronized workspaces:
1. **Backoffice Member Directory & Subscription Management (`/members`):** Used by `Administrator`, `Gym Owner`, and `Front Desk Staff` to register walk-in members (`MEM-YYYY-XXXX`), approve `Pending Approval` plan requests submitted from the Member Portal, directly enroll or renew members into duration-based plans (with automatic date-stacking for early renewals), freeze/unfreeze subscriptions using the `freeze_reasons` reference table dropdown, and view complete subscription history.
2. **Dedicated Gym Member Landing Portal (`/member-portal`):** Used exclusively by `Gym Member` (`MEMBER` role) to track their active membership countdown, launch their personal Member QR Pass or Scan Gym Venue QR camera, browse active membership plans, submit or cancel a `Pending Approval` plan request, and view/update their own profile and subscription history.

### Key Product Rules Codified in Feature 03 (`UD-005`, `UD-006`, `UD-014` to `UD-020`)
1. **Structured Name Fields Everywhere (`UD-014`):** Both `MemberDrawer` (backoffice) and `EditMyProfileModal` (Member Portal) use `first_name` (**Required**, 2–50 chars), `middle_name` (**Optional**, max 50 chars), and `last_name` (**Required**, 2–50 chars).
2. **First-Column (`Name`) Kebab Action Dropdown (`UD-015`):** In the `/members` table, the first column header is **`Name`**, and the **`⋮` Kebab icon button** is positioned at the trailing right edge of the `Name` cell, opening a floating dropdown menu of member and subscription actions.
3. **Reference Table `code` vs. User-Friendly `description` (`UD-016`, `UD-019`):**
   * `membership_statuses`: `'PENDING'` $\to$ **`Pending Approval`**, `'ACTIVE'` $\to$ **`Active`** (or **`Expiring Soon`** when $\le 3$ days remain), `'FROZEN'` $\to$ **`Frozen`**, `'EXPIRED'` $\to$ **`Expired`**, `'CANCELLED'` $\to$ **`Cancelled`**.
   * `freeze_reasons`: `'MEDICAL'` $\to$ **`Medical or Injury Recovery`**, `'TRAVEL'` $\to$ **`Out-of-Town Travel / Vacation`**, `'WORK_ACADEMIC'` $\to$ **`Work or Academic Schedule`**, `'PERSONAL'` $\to$ **`Personal or Family Emergency`**, `'OTHER'` $\to$ **`Other Approved Hold`**.
4. **Walk-In Registration with Optional Portal Login Account (`UD-019`):** In `MemberDrawer`, Mobile Phone (`phone *`) is required while Email is optional for fast walk-in registration. If the staff/owner toggles on *"Also create Member Portal login account"* and provides `Email Address *` + `Initial Password *` (8+ chars, 1 uppercase, 1 lowercase, 1 special char), the member's verified `MEMBER` login account (`is_email_verified = true`) is created in the same transaction.
5. **Date-Stacked Early Renewals & Freeze Extension Math (`ADR-003`, `ADR-005`):**
   * Renewing an `Active` membership before its `end_date` stacks the new plan's `duration_days` onto `current_end_date + 1 day` so zero prepaid days are lost.
   * Unfreezing a `Frozen` membership automatically extends `end_date` by the exact number of `frozen_days` elapsed ($\max(1, \text{CURRENT\_DATE} - \text{frozen\_at::date})$).
6. **Zero HTTP Status Codes in UI Messages (`UD-016`):** All validation errors, banners, and toasts use clean humanized phrasing without `HTTP 400`, `HTTP 403`, or `HTTP 409`.

---

## 2. 4-Role Permission Matrix for Feature 03

| Capability / Screen / Action | `Administrator` (`ADMIN`) | `Gym Owner` (`OWNER`) | `Front Desk Staff` (`STAFF`) | `Gym Member` (`MEMBER`) |
| :--- | :---: | :---: | :---: | :---: |
| **Backoffice Members Directory (`/members`)** | **Yes** | **Yes** | **Yes** | No (Redirected to `/member-portal`) |
| **Register Walk-In Member & Edit Member (`MemberDrawer`)** | **Yes** | **Yes** | **Yes** | No (Edits own profile in Portal) |
| **Approve `Pending Approval` Plan Request (`ApproveRequestModal`)** | **Yes** | **Yes** | **Yes** | No (Submits/Cancels own request) |
| **Direct Enroll / Date-Stacked Renew (`SubscriptionDrawer`)** | **Yes** | **Yes** | **Yes** | No (Requests plan via Portal) |
| **Freeze / Unfreeze Membership (`FreezeModal` / `UnfreezeModal`)** | **Yes** | **Yes** | **Yes** | No |
| **Cancel Active Subscription (`CancelSubscriptionModal`)** | **Yes** | **Yes** | **No (Hidden & Blocked)** | No |
| **Dedicated Member Landing Portal (`/member-portal`)** | Preview / Admin View | Preview / Owner View | No | **Primary Landing Workspace** |
| **Request / Cancel `Pending Approval` Plan (`RequestPlanModal`)** | N/A | N/A | N/A | **Yes** |

---

## 3. User Stories, Field Validations, States & Acceptance Criteria

---

### `US-MEM-01`: Backoffice Member Directory (`/members`) with Search, Status Filters & First-Column (`Name`) Kebab Dropdown

* **User Story:**  
  *As an Administrator, Gym Owner, or Front Desk Staff member, I want to search and filter the member directory by name, member ID (`MEM-YYYY-XXXX`), phone number, or subscription status (`All Members`, `Pending Approval`, `Active`, `Expiring Soon`, `Frozen`, `Expired`, `No Plan`)—with an interactive Kebab dropdown (`⋮`) placed at the right edge of the first column (`Name`)—so that I can manage any member's subscription quickly.*

* **Pages & Components Involved:**
  * **Page:** `MembersPage` (`/members`) inside the Backoffice `AppShell` (`Members` active in the left sidebar).
  * **KPI Summary Strip:** 4 cards (*Total Members*, *Active Memberships*, *Pending Plan Requests*, *Expiring Soon ($\le 3$ Days)*).
  * **Data Table Columns (`UD-015` & `UD-016`):**
    1. **`Name`** — Formatted full name (`{first_name} {middle_name?} {last_name}`) + monospace `MEM-YYYY-XXXX` subtext, with the **`⋮` Kebab icon button** at the trailing right edge of the `Name` cell.
    2. **`Contact`** — Mobile Phone (`0917...`) and Email Address (or `Walk-In (No Portal Login)` caption).
    3. **`Current Plan`** — Frozen `plan_name_snapshot` (`Month Access — 30 Days`) or `Requested: {Plan Name}` when `Pending Approval`, or `No Active Plan`.
    4. **`Validity & Days Left`** — `Start Date → End Date` + tabular countdown badge (`24 Days Left`, `2 Days Left`, `Frozen • 18 Days Saved`, `Awaiting Front-Desk Approval`).
    5. **`Status`** — User-friendly `membership_statuses.description` pill (`Active`, `Pending Approval`, `Expiring Soon`, `Frozen`, `Expired`, `Cancelled`, `No Plan`).

* **Behavioral Acceptance Criteria (`US-MEM-01`):**
  * **AC-01.1 (First-Column `Name` Header & Context-Aware Kebab Dropdown):** The first column header is **`Name`**. Clicking `⋮` at the right edge of the `Name` cell opens a floating dropdown menu tailored to the member's current subscription status and the viewer's role:
    * If status is `Pending Approval`: Shows **`Approve Pending Request`** at the top in Royal Blue.
    * Always shows **`Enroll / Renew Plan`**, **`View Subscription History`**, and **`Edit Member Details`**.
    * If status is `Active`: Shows **`Freeze Membership`**.
    * If status is `Frozen`: Shows **`Unfreeze Membership`**.
    * If viewer is `Administrator` or `Gym Owner` and status is `Active` or `Frozen`: Shows **`Cancel Membership`** at the bottom in rose red (hidden when viewed by `Front Desk Staff`).
  * **AC-01.2 (Instant Search & Status Pill Filtering):** Typing in the search bar matches `first_name`, `middle_name`, `last_name`, `member_code` (`MEM-YYYY-XXXX`), `phone`, or `email`. Clicking any status filter pill filters the table immediately.

---

### `US-MEM-02`: Walk-In Member Registration with Mandatory Review & Confirmation Step Before Activating (`MemberDrawer` — 540px + Review Step)

* **User Story:**  
  *As a Front Desk Staff member, Gym Owner, or Administrator, I want to register walk-in members using `first_name` (required), `middle_name` (optional), `last_name` (required), `phone` (required), optional Portal Login credentials, and an initial Membership Plan—and review all entered details on a dedicated **Review & Confirm** view before activating and confirming—so that typos or wrong plan selections are caught before activation.*

* **Drawers, Review View & Modals Involved:**
  * **Drawer / Flow:** `MemberDrawer` (`max-w-[540px]` right slide-in drawer with a 2-step progressive flow on Create):
    * **Step 1 (`Enter Member & Plan Details`):** Collects `First Name *`, `Middle Name (Optional)`, `Last Name *`, `Mobile Phone *`, `Gender *`, `Birth Date (Optional)`, optional `"Also create Member Portal login account"` (`Email Address *` + `Initial Password *`), and `Initial Membership Plan` selector (*Month Access — 30 Days*, *Week Access — 7 Days*, *Day Access — 1 Day*, *90-Days Access — 90 Days*, or *Profile Only — Enroll Later*), followed by a **`Proceed to Review →`** button.
    * **Step 2 (`Review Member & Plan Before Activating` — `UD-021`):** Dedicated review screen displaying:
      1. **Member Identity & Contact Card:** Formatted Full Name, First/Middle/Last breakdown, Mobile Phone Number, Gender (`genders.description`), Birth Date, and Portal Login Account status (`Verified Portal Login: {email}` or `Walk-In Profile Only`).
      2. **Selected Plan & Validity Activation Card:** Plan Name, Duration (`{X} Days`), Start Date $\to$ End Date validity range, and 12% BIR VAT-Inclusive Price Breakdown (`Vatable Sales Net`, `12% Output VAT`, `Total Plan Price`).
      3. **Verification Callout & Actions:** `← Back to Edit Details` button (returns to Step 1 with all inputs preserved) and `Confirm & Activate Member` CTA button.
  * **Modal:** `DirtyGuardModal` (`z-[70]` unsaved-changes confirmation modal).

* **Field Validation Rules (`MemberDrawer` — Zero HTTP Codes per `UD-016`):**
  | Field | Type | Constraints & Validation Rules | Exact Humanized Validation Error Message |
  | :--- | :--- | :--- | :--- |
  | `first_name` | `string` | **Required.** Trimmed length `2–50` characters. | *"First name is required and must be between 2 and 50 characters."* |
  | `middle_name` | `string` | **Optional.** Trimmed length max `50` characters. | *"Middle name cannot exceed 50 characters."* |
  | `last_name` | `string` | **Required.** Trimmed length `2–50` characters. | *"Last name is required and must be between 2 and 50 characters."* |
  | `phone` | `string` | **Required.** Valid PH mobile (`09XXXXXXXXX` or `+639XXXXXXXXX`), unique in `members`. | *"Please enter a valid 11-digit mobile number (e.g., 09171234567)."* / *"A member with this phone number is already registered."* |
  | `gender_code` | `string` | **Required.** Dropdown displays `genders.description` (`Male`, `Female`, `Non-Binary`, `Prefer Not to Say`). | *"Please select a gender option."* |
  | `birth_date` | `date` | **Optional.** Past calendar date, age $\ge 12$ years. | *"Please enter a valid birth date (member must be at least 12 years old)."* |
  | `create_portal_login` | `boolean` | **Optional Toggle on Create.** Default `false` for quick walk-in; when `true`, requires `email` and `password`. | N/A |
  | `email` | `string` | **Optional for Walk-In; Required when `create_portal_login = true`.** Valid email format, unique in `users`. | *"Please enter a valid email address."* / *"An account with this email address is already registered."* |
  | `password` | `string` | **Required when `create_portal_login = true`.** `8–72` chars, at least 1 uppercase, 1 lowercase, and 1 special character (with eye toggle). | *"Password must be at least 8 characters long and include at least 1 uppercase letter, 1 lowercase letter, and 1 special character."* |

* **Behavioral Acceptance Criteria (`US-MEM-02`):**
  * **AC-02.1 (Mandatory Review Step Before Activating — `UD-021`):** Clicking `Proceed to Review →` in Step 1 of `MemberDrawer` validates all required fields (`first_name`, `last_name`, `phone`, `gender_code`, and optional `email`/`password` if Portal Login is enabled). If valid, it transitions to **Step 2 (`Review & Confirm Member Activation`)** without writing to the database yet.
  * **AC-02.2 (Review Summary Completeness & Back Navigation):** The Review view displays the member's structured name fields, phone, gender description, birth date, portal login email status, selected membership plan, computed `Start Date → End Date` validity, and 12% BIR VAT breakdown (`Vatable Sales Net`, `12% Output VAT`, `Total Plan Price`). Clicking `← Back to Edit Details` returns to Step 1 with all entered values intact.
  * **AC-02.3 (Atomic `MEM-YYYY-XXXX`, Portal Account & Plan Activation on Confirm):** Clicking `Confirm & Activate Member` on the Review view executes a single ACID transaction that:
    1. Generates `member_code` (`MEM-YYYY-XXXX` via `nextval('member_code_seq')`) and a unique `qr_token`.
    2. If `Also create Member Portal login account` was checked, inserts the linked `users` row (`role_code = 'MEMBER'`, `is_email_verified = true`).
    3. If an initial membership plan was selected, inserts the active `member_subscriptions` row (`status_code = 'ACTIVE'`, `start_date = CURRENT_DATE`, `end_date = CURRENT_DATE + duration_days - 1`) with frozen snapshot pricing.

---

### `US-MEM-03`: Direct Plan Enrollment, Pending Plan Request Approval & Date-Stacked Renewals (`SubscriptionDrawer` — 540px & `ApproveRequestModal`)

* **User Story:**  
  *As a Front Desk Staff member, Gym Owner, or Administrator, I want to approve a member's `Pending Approval` plan request or directly enroll/renew a member into any active duration-based plan—automatically stacking the new duration onto their existing expiration date when renewing early—so that members never lose remaining prepaid days.*

* **Drawers & Modals Involved:**
  * **Drawer:** `SubscriptionDrawer` (`max-w-[540px]` right slide-in drawer for `Enroll or Renew Membership Plan`).
  * **Modal:** `ApproveRequestModal` (1-click confirmation dialog when approving a member's `Pending Approval` plan request).

* **Field Validation Rules (`SubscriptionDrawer`):**
  | Field | Type | Constraints & Validation Rules | Exact Humanized Validation Error Message |
  | :--- | :--- | :--- | :--- |
  | `plan_id` | `uuid` | **Required.** Must reference an active plan (`is_active = true`) in `membership_plans`. | *"Please select an active membership plan."* |
  | `notes` | `string` | **Optional.** Trimmed length max `250` characters. | *"Enrollment notes cannot exceed 250 characters."* |

* **Behavioral Acceptance Criteria (`US-MEM-03`):**
  * **AC-03.1 (Date-Stacked Early Renewal Math):**
    * If the member has no active subscription or their previous subscription is `Expired` / `Cancelled`:
      $$\text{start\_date} = \text{CURRENT\_DATE}, \quad \text{end\_date} = \text{CURRENT\_DATE} + (\text{duration\_days} - 1)$$
    * If the member currently has an `Active` subscription with `current_end_date >= CURRENT_DATE`:
      $$\text{new\_start\_date} = \text{current\_end\_date} + 1\text{ day}, \quad \text{new\_end\_date} = \text{new\_start\_date} + (\text{duration\_days} - 1)$$
    * `SubscriptionDrawer` and `ApproveRequestModal` display a live preview of the stacked dates and total days after renewal.
  * **AC-03.2 (Historical Price & Duration Snapshot Freezing):** Enrolling or approving a plan freezes `plan_name_snapshot`, `duration_days_snapshot`, and `plan_price_at_purchase` on the `member_subscriptions` row.
  * **AC-03.3 (Owner Audit Notification on Staff Activation):** When `Front Desk Staff` approves a request or enrolls/renews a member, an **In-App Owner Notification** (`STAFF_ACTION_AUDIT`) is recorded for the `Gym Owner`.

---

### `US-MEM-04`: Subscription Freeze (`FreezeModal` with `freeze_reasons` Dropdown), Unfreeze Date-Extension Math (`UnfreezeModal`) & Owner/Admin Cancellation (`CancelSubscriptionModal`)

* **User Story:**  
  *As an authorized backoffice user, I want to freeze an active membership by selecting a reason from the `freeze_reasons` reference dropdown—and when unfreezing, automatically extend the member's expiration date by the exact number of frozen days—while restricting full subscription cancellation to the Gym Owner and Administrator.*

* **Modals Involved:**
  * **`FreezeModal`:** Contains the **`Freeze Reason *` Dropdown** populated from `freeze_reasons(code, description)` (`Medical or Injury Recovery`, `Out-of-Town Travel / Vacation`, `Work or Academic Schedule`, `Personal or Family Emergency`, `Other Approved Hold`) + optional `Additional Notes`.
  * **`UnfreezeModal`:** Displays `Frozen Since`, `Freeze Reason` (`freeze_reasons.description`), `Frozen Days Elapsed` ($\max(1, \text{CURRENT\_DATE} - \text{frozen\_at::date})$), `Previous End Date`, and `New Extended End Date`.
  * **`CancelSubscriptionModal` (`Administrator` & `Gym Owner` only):** Requires a `Cancellation Reason *` (`5–250` characters) before setting `status_code = 'CANCELLED'`.

* **Field Validation Rules (`FreezeModal` & `CancelSubscriptionModal`):**
  | Field | Type | Constraints & Validation Rules | Exact Humanized Validation Error Message |
  | :--- | :--- | :--- | :--- |
  | `freeze_reason_code` | `string` | **Required in `FreezeModal`.** Must exist in `freeze_reasons(code)`. | *"Please select a reason for freezing this membership."* |
  | `freeze_notes` | `string` | **Optional in `FreezeModal`.** Max `200` characters. | *"Additional notes cannot exceed 200 characters."* |
  | `cancel_reason` | `string` | **Required in `CancelSubscriptionModal`.** Trimmed length `5–250` characters. | *"Please provide a cancellation reason of at least 5 characters."* |

* **Behavioral Acceptance Criteria (`US-MEM-04`):**
  * **AC-04.1 (`freeze_reasons` Reference Dropdown):** `FreezeModal` displays the user-friendly `freeze_reasons.description` in the dropdown while submitting `freeze_reason_code` (`'MEDICAL'`, `'TRAVEL'`, `'WORK_ACADEMIC'`, `'PERSONAL'`, `'OTHER'`). Confirming locks the subscription row (`FOR UPDATE`), sets `status_code = 'FROZEN'`, `frozen_at = NOW()`, and `freeze_reason_code`.
  * **AC-04.2 (Automatic Unfreeze Date-Extension Math):** Confirming `UnfreezeModal` computes `elapsed_days = GREATEST(1, CURRENT_DATE - (frozen_at AT TIME ZONE 'Asia/Manila')::date)`, updates `end_date = end_date + elapsed_days`, increments `frozen_days = frozen_days + elapsed_days`, clears `frozen_at`, and restores `status_code = 'ACTIVE'`.
  * **AC-04.3 (Role Restriction on Cancel Subscription):** Only `Administrator` and `Gym Owner` can cancel a subscription. If a `Front Desk Staff` user attempts to call the cancel endpoint, the API rejects the request with: *"Only a Gym Owner or Administrator can cancel a membership subscription."*

---

### `US-MEM-05`: Dedicated Gym Member Landing Portal (`/member-portal`) — Active Plan Countdown, Request / Renew Plan Flow (`PENDING`) & QR Shortcuts

* **User Story:**  
  *As a logged-in Gym Member, I want to land on a dedicated Member Portal that displays my current membership status, days remaining countdown, personal Member ID (`MEM-YYYY-XXXX`), QR attendance buttons, and the catalog of active membership plans—allowing me to submit or cancel a `Pending Approval` plan request.*

* **Pages & Modals Involved:**
  * **Page:** `MemberPortalPage` (`/member-portal`) wrapped in `MemberPortalShell` (top member header with `mad-max-logo.svg`, member badge, and `Log Out` button—no backoffice sidebar).
  * **Modal:** `RequestPlanModal` (confirms requesting an active plan, shows 12% VAT-inclusive price, and explains front-desk payment activation).

* **Behavioral Acceptance Criteria (`US-MEM-05`):**
  * **AC-05.1 (Member Status & Countdown Hero Card):** Displays the member's full name, `MEM-YYYY-XXXX`, status badge (`Active`, `Pending Approval`, `Expiring Soon`, `Frozen`, `Expired`, `No Active Plan`), days remaining progress bar, validity dates, and quick action buttons (`Show My Member QR` and `Scan Gym Venue QR`).
  * **AC-05.2 (Submit & Cancel `Pending Approval` Plan Request):**
    * Clicking `Request This Plan` (or `Request Early Renewal`) on any active plan card opens `RequestPlanModal`.
    * Confirming creates a `member_subscriptions` record with `status_code = 'PENDING'` and dispatches an **Owner In-App Notification** (`NEW_PLAN_REQUEST`: *"{Name} ({MEM-YYYY-XXXX}) requested '{Plan Name}' (₱{Price})."*).
    * While a `Pending Approval` request exists, a prominent status banner appears on `/member-portal` showing the requested plan and a `Cancel Request` button.

---

### `US-MEM-06`: Member Subscription History & Profile Self-Update (`MemberHistoryModal` & `EditMyProfileModal`)

* **User Story:**  
  *As a Gym Member or backoffice team member, I want to view the chronological history of a member's subscriptions (including frozen days, freeze reasons, and snapshot prices) and allow the member to update their own profile details in the Member Portal.*

* **Modals Involved:**
  * `MemberHistoryModal` (Opened in `/members` via first-column `⋮` $\to$ `View Subscription History`).
  * `EditMyProfileModal` (Opened in `/member-portal` via `Edit My Profile`, validating `first_name *`, `middle_name`, `last_name *`, `phone *`, `gender_code *`, and `birth_date`).
