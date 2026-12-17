# Feature 02 Requirements: Dynamic Duration-Based Membership Plans Catalog (`02-dynamic-membership-plans-requirements.md`)

> **Sprint / Module:** Sprint 2 — `02-dynamic-membership-plans`  
> **Companion Spec:** [`02-dynamic-membership-plans-specs.md`](./02-dynamic-membership-plans-specs.md)  
> **Interactive Prototype:** [`design/prototype.html`](./design/prototype.html)  
> **Backlog Reference:** Visit/Session-Based Membership Packs are banked in [`backlog.md`](../../../backlog.md) (`BL-001` per `UD-017`).  
> **Platforms Covered:** Shared Express/PostgreSQL Backend (`backend/`), React 18 Web App (`frontend/`), and Ionic React Mobile App (`mobile/`)

---

## 1. Module Overview & Scope

This module governs the **Dynamic Membership Plans Catalog** for **Mad Max Gym**. It comes pre-seeded with four core duration-based access tiers (**Day Access**, **Week Access**, **Month Access**, and **90-Days Access**) while allowing the **Administrator** and **Gym Owner** to dynamically create, edit, duplicate, deactivate, and reactivate an unlimited number of custom duration-based plans (measured in days) with live **12% Philippine BIR VAT-inclusive pricing**.

### Key Product Rules Codified in Feature 02 (`UD-008`, `UD-015`, `UD-016`, `UD-017`, `UD-018`)
1. **Pure Duration-Based Access Plans (`UD-017`):** Every plan defines a validity duration in days (`duration_days` $\ge 1$, e.g., `1`, `7`, `15`, `30`, `90`, `180`, `365`). Visit/session-pack plans are banked in [`backlog.md`](../../../backlog.md) (`BL-001`).
2. **Unlimited Dynamic Plan Creation (`UD-008`):** Plans are never hardcoded in the UI. Administrators and Gym Owners can add any number of custom duration plans via the 540px `PlanDrawer`.
3. **First-Column (`Name`) Kebab Action Dropdown (`UD-015`):** In the Membership Plans table, the first column header is **`Name`**, and the **`⋮` Kebab icon button** is positioned at the trailing right edge of the `Name` cell, opening a floating dropdown menu (`Edit Plan`, `Duplicate Plan`, `Deactivate Plan` / `Activate Plan`).
4. **Zero HTTP Status Codes & User-Friendly Role Descriptions (`UD-016`):** All error banners, validation messages, and toasts use clean humanized text with zero `HTTP 400` / `HTTP 403` / `HTTP 409` codes, and all role displays render user-friendly descriptions (`Administrator`, `Gym Owner`, `Front Desk Staff`, `Gym Member`).
5. **12% BIR VAT-Inclusive Pricing & Historical Price Freezing (`ADR-005`):** All plan prices are tax-inclusive in Philippine Peso (`₱`). Editing a plan's price or duration affects only future enrollments/renewals—existing active member subscriptions preserve their frozen `plan_name_snapshot`, `plan_price_at_purchase`, and `duration_days_snapshot`.

---

## 2. 4-Role Permission Matrix for Feature 02

| Capability / Screen / Action | `Administrator` (`ADMIN`) | `Gym Owner` (`OWNER`) | `Front Desk Staff` (`STAFF`) | `Gym Member` (`MEMBER`) |
| :--- | :---: | :---: | :---: | :---: |
| **View Membership Plans Backoffice Page (`/plans`)** | **Yes (All Plans)** | **Yes (All Plans)** | **Yes (Read-Only Catalog)** | No (Redirected to Member Portal) |
| **Browse Active Plans in Member Portal (`/member-portal`)** | N/A | N/A | N/A | **Yes (`is_active = true` only)** |
| **Create New Custom Plan (`+ Add Membership Plan` / `PlanDrawer`)** | **Yes** | **Yes** | No (Button Hidden) | No |
| **Edit Existing Plan (`⋮` $\to$ `Edit Plan`)** | **Yes** | **Yes** | No (Kebab Hidden) | No |
| **Duplicate Existing Plan (`⋮` $\to$ `Duplicate Plan`)** | **Yes** | **Yes** | No (Kebab Hidden) | No |
| **Deactivate / Reactivate Plan (`⋮` $\to$ `Deactivate / Activate Plan`)** | **Yes** | **Yes** | No (Kebab Hidden) | No |

---

## 3. Default Seeded Membership Plans (`UD-008`)

| Default Plan Name | Duration (`duration_days`) | Price (12% VAT-Inclusive) | Net Price (Excl. VAT) | 12% VAT Amount | Description |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Day Access** | `1 Day` | `₱150.00` | `₱133.93` | `₱16.07` | Full single-day gym floor & strength equipment access. |
| **Week Access** | `7 Days` | `₱500.00` | `₱446.43` | `₱53.57` | 7 consecutive days of unlimited gym & strength training access. |
| **Month Access** | `30 Days` | `₱1,500.00` | `₱1,339.29` | `₱160.71` | 30 days of unlimited iron, cardio, and strength zone access. |
| **90-Days Access** | `90 Days` | `₱4,000.00` | `₱3,571.43` | `₱428.57` | 90-day quarterly transformation pass with full facility access. |

---

## 4. User Stories, Field Validations, States & Acceptance Criteria

---

### `US-PLAN-01`: Membership Plans Directory with Search, Status Filters, First-Column Kebab Dropdown & Seeded Default Plans

* **User Story:**  
  *As an Administrator, Gym Owner, or Front Desk Staff member, I want to view the catalog of duration-based membership plans—pre-loaded with Day Access (1 Day), Week Access (7 Days), Month Access (30 Days), and 90-Days Access (90 Days)—with search and status filters (`All`, `Active`, `Inactive`), so that I can inspect plan pricing, validity days, and active subscriber counts at a glance.*

* **Pages & Components Involved:**
  * **Page:** `MembershipPlansPage` (`/plans`) inside the Backoffice `AppShell` (`Membership Plans` active in the left sidebar).
  * **KPI Summary Strip:** 4 cards (*Total Plans*, *Active Plans*, *Total Active Subscribers*, *Plan Price Range*).
  * **Filter & Search Toolbar:** Instant debounced search input (filters by plan name or description) + Status Filter Pills (`All Plans`, `Active`, `Inactive`).
  * **Plans Data Table (`UD-015`):**
    1. **`Name`** — Displays the plan name, optional description subtext, and the **`⋮` Kebab icon button** at the trailing right edge of the `Name` cell (rendered for `Administrator` and `Gym Owner`).
    2. **`Duration`** — Formatted in tabular monospace (`1 Day`, `7 Days`, `30 Days`, `90 Days`).
    3. **`Price (VAT-Inclusive)`** — Formatted PHP amount (`₱1,500.00`) with a subtle 12% VAT breakdown caption (`Net: ₱1,339.29 • VAT: ₱160.71`).
    4. **`Active Subscribers`** — Monospace badge showing the number of currently active members on that plan.
    5. **`Status`** — Semantic status badge (`Active` in emerald or `Inactive` in neutral gray).

* **UI States Matrix (`US-PLAN-01`):**
  * **Shimmer Skeleton Loader State:** Displays metallic silver-gray shimmer placeholders for the 4 KPI cards and table rows while loading.
  * **Empty Filter / Search State:** Displays a clean SVG icon card with *"No membership plans match your search or filter."* and a `Reset Filters` button.

* **Behavioral Acceptance Criteria (`US-PLAN-01`):**
  * **AC-01.1 (Default Plans & Unlimited Catalog):** On initial load, `/plans` renders the 4 seeded plans (`Day Access`, `Week Access`, `Month Access`, `90-Days Access`) plus any custom plans created by the Gym Owner or Administrator, sorted by `duration_days ASC, price ASC`.
  * **AC-01.2 (First-Column `Name` Header & Kebab Dropdown):** The first column is titled **`Name`**. Clicking the `⋮` Kebab icon at the right edge of the `Name` cell opens a floating dropdown menu with `Edit Plan`, `Duplicate Plan`, and `Deactivate Plan` (or `Activate Plan` if currently inactive).
  * **AC-01.3 (Instant Search & Status Filtering):** Typing in the search bar or clicking `All Plans`, `Active`, or `Inactive` filters the displayed rows immediately without page reload.

---

### `US-PLAN-02`: Create & Edit Dynamic Duration-Based Membership Plans (`PlanDrawer` — 540px) with Live 12% BIR VAT Breakdown

* **User Story:**  
  *As an Administrator or Gym Owner, I want to add new custom duration-based membership plans (such as 15-Days Access, 180-Days Access, or 365-Days Annual Access) or edit existing plans inside a 540px slide-in drawer—with quick duration preset pills, a live 12% BIR VAT breakdown, and unsaved-changes protection—so that our gym's offerings can grow dynamically.*

* **Drawers & Modals Involved:**
  * **Drawer:** `PlanDrawer` (`max-w-[540px]` right slide-in drawer with title `Add Membership Plan` or `Edit Membership Plan — {Name}` and descriptive purpose subtitle).
  * **Modal:** `DirtyGuardModal` (`z-[70]` centered confirmation modal triggered when closing a modified `PlanDrawer` via `Esc`, backdrop click, or `Cancel`).

* **Field Validation Rules (`PlanDrawer` — Zero HTTP Codes per `UD-016`):**
  | Field | Type | Constraints & Validation Rules | Exact Humanized Validation Error Message |
  | :--- | :--- | :--- | :--- |
  | `name` | `string` | **Required.** Trimmed length between `2` and `80` characters; unique (case-insensitive) in `membership_plans`. | *"Plan name is required and must be between 2 and 80 characters."* / *"A membership plan with this name already exists."* |
  | `duration_days` | `integer` | **Required.** Whole integer between `1` and `3650` days. | *"Duration must be a whole number of days between 1 and 3,650."* |
  | `price` | `numeric(10,2)` | **Required.** Numeric value $> 0$ and $\le 500000.00$. | *"Please enter a valid plan price greater than ₱0.00."* |
  | `description` | `string` | **Optional.** Trimmed length max `250` characters. | *"Plan description cannot exceed 250 characters."* |
  | `is_active` | `boolean` | **Required.** Boolean (`true` / `false`), default `true`. | N/A |

* **UI States Matrix (`US-PLAN-02`):**
  * **Inline Field Error States:** Red border (`border-rose-500`) and humanized error text beneath `Plan Name *`, `Duration (Days) *`, `Price (₱) *`, or `Description`.
  * **Banner Error State (Duplicate Plan Name):** *"A membership plan with this name already exists."*
  * **Warning Banner State (Historical Snapshot Notice in Edit Mode):** When editing an existing plan that has active subscribers, displays an amber info/warning callout inside `PlanDrawer`: *"Changes to price or duration apply only to new enrollments and future renewals. Existing active member subscriptions keep their original price and expiration date."*
  * **Warning Modal (`DirtyGuardModal`):** *"You have unsaved changes in this form. Are you sure you want to discard your edits?"* (`Keep Editing` vs. `Discard Changes`).
  * **Success Toasts:**
    * Create: *"Membership plan '{Name}' ({Duration} Days — ₱{Price}) created successfully."*
    * Edit: *"Membership plan '{Name}' updated successfully."*

* **Behavioral Acceptance Criteria (`US-PLAN-02`):**
  * **AC-02.1 (Quick Duration Preset Pills + Custom Day Input):** Inside `PlanDrawer`, clicking a preset pill (`1 Day`, `7 Days`, `15 Days`, `30 Days`, `90 Days`, `180 Days`, `365 Days`) populates the `Duration (Days) *` field, while allowing the user to type any custom whole number of days (`1` to `3,650`).
  * **AC-02.2 (Live 12% BIR VAT-Inclusive Breakdown Card):** As the user types in `Price (₱) *`, the drawer's VAT Breakdown Card updates in real time using `tabular-nums`:
    * `Vatable Sales (Net of VAT)` = $\text{ round}(\text{Price} / 1.12, 2)$
    * `12% VAT Amount` = $\text{Price} - \text{Vatable Sales}$
    * `Total Plan Price (VAT-Inclusive)` = $\text{Price}$
    * `Daily Effective Rate` = $\text{round}(\text{Price} / \text{Duration Days}, 2)$ per day
  * **AC-02.3 (Dirty-State Guard):** Modifying any input in `PlanDrawer` and clicking `Cancel`, pressing `Esc`, or clicking the backdrop opens `DirtyGuardModal` before discarding changes.

---

### `US-PLAN-03`: Duplicate Plan & Safe Soft-Deactivation / Reactivation (`DeactivatePlanModal`)

* **User Story:**  
  *As an Administrator or Gym Owner, I want to duplicate an existing plan as a starting template or deactivate/reactivate a plan from the first-column Kebab dropdown (`⋮`)—without deleting database rows or affecting currently subscribed members—so that seasonal or retired plans can be managed safely.*

* **Modals Involved:**
  * **Modal:** `DeactivatePlanModal` (Centered confirmation warning modal before setting `is_active = false`).

* **UI States Matrix (`US-PLAN-03`):**
  * **Warning Modal (`DeactivatePlanModal`):** *"Deactivating '{Name}' will hide it from the Member Portal and new enrollments. Current active subscribers on this plan will keep their membership until their expiration date. Do you want to proceed?"*
  * **Info Toast (Duplicate Plan Opened):** *"Duplicating '{Name}'. Review the details and click Save Plan."*
  * **Success Toasts:**
    * Deactivate: *"'{Name}' is now Inactive and hidden from new enrollments."*
    * Activate: *"'{Name}' is now Active and available for member enrollment."*

* **Behavioral Acceptance Criteria (`US-PLAN-03`):**
  * **AC-03.1 (1-Click Plan Duplication):** Clicking `⋮` $\to$ `Duplicate Plan` on any row opens `PlanDrawer` in Create mode pre-populated with `name = "{Original Name} (Copy)"`, `duration_days`, `price`, and `description`, marking the drawer dirty so the user can adjust and save a new plan in seconds.
  * **AC-03.2 (Safe Soft-Deactivation & Referential Integrity):** Plans are never hard-deleted (`DELETE FROM membership_plans` is prohibited). Clicking `⋮` $\to$ `Deactivate Plan` opens `DeactivatePlanModal`; confirming sets `is_active = false`, hiding the plan from new member requests while leaving existing `member_subscriptions` intact.

---

### `US-PLAN-04`: 4-Role Access Control for Membership Plans (`Administrator` & `Gym Owner` vs. `Front Desk Staff` vs. `Gym Member`)

* **User Story:**  
  *As an Administrator or Gym Owner, I want Front Desk Staff to have read-only access to the Membership Plans catalog and Gym Members to only see active plans inside their Member Portal, so that plan pricing and durations cannot be modified by unauthorized roles.*

* **UI States Matrix (`US-PLAN-04`):**
  * **Read-Only Notice Banner (when viewed by `Front Desk Staff`):** *"View Only: Front Desk Staff can browse membership plans and pricing. Contact the Gym Owner or Administrator to add or edit plans."*
  * **Error Banner (Unauthorized API Mutation Attempt):** *"Only an Administrator or Gym Owner can create or modify membership plans."*
  * **Warning Toast (Route Guard if `Gym Member` navigates to `/plans`):** *"Access restricted: Gym Members cannot view the backoffice plans manager."*

* **Behavioral Acceptance Criteria (`US-PLAN-04`):**
  * **AC-04.1 (`Administrator` & `Gym Owner` Full Management):** Both `Administrator` and `Gym Owner` can create, edit, duplicate, deactivate, and reactivate any membership plan.
  * **AC-04.2 (`Front Desk Staff` Read-Only Mode):** When logged in as `Front Desk Staff`, the `+ Add Membership Plan` CTA button and the first-column `⋮` Kebab buttons are hidden, and the read-only notice badge is shown.
  * **AC-04.3 (`Gym Member` Active-Only Filter):** When the Member Portal requests `/api/v1/plans`, the API returns only plans where `is_active = true`.
