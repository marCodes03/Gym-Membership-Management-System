# Feature 01 Requirements: Multi-Role Authentication, 4-Role RBAC, Public Member Registration & Email SMTP OTP (`01-auth-rbac-and-otp-registration-requirements.md`)

> **Sprint / Module:** Sprint 1 — `01-auth-rbac-and-otp-registration`  
> **Companion Spec:** [`01-auth-rbac-and-otp-registration-specs.md`](./01-auth-rbac-and-otp-registration-specs.md)  
> **Interactive Prototype:** [`design/prototype.html`](./design/prototype.html)  
> **Platforms Covered:** Shared Express/PostgreSQL Backend (`backend/`), React 18 Web App (`frontend/`), and Ionic React Mobile App (`mobile/`)

---

## 1. Module Overview & Scope

This module governs identity, authentication, external member self-registration, 6-digit Email SMTP One-Time Password (OTP) verification, forgot-password recovery, and strict 4-role access control (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`) across both the Web Application (`frontend/`) and the Ionic React Mobile Application (`mobile/`).

### Key Product Rules Codified in Feature 01 (`UD-005`, `UD-006`, `UD-014`)
1. **Structured Name Fields Everywhere (`UD-014`):** All user and member forms/tables split personal names into three distinct fields:
   * `first_name` (**Required**, 2–50 characters)
   * `middle_name` (**Optional**, max 50 characters)
   * `last_name` (**Required**, 2–50 characters)
2. **Dedicated Pages for Public Auth Flows (`UD-014`):**
   * `/login` (`LoginPage`) — Multi-role Email + Password sign-in with eye-icon visibility toggle.
   * `/register` (`PublicRegisterPage`) — External Public Member Self-Registration page with 6-digit Email SMTP OTP verification step.
   * `/forgot-password` (`ForgotPasswordPage`) — Dedicated standalone 3-step Forgot Password & Email SMTP 6-digit OTP reset page (not a modal).
3. **Standardized Transactional HTML OTP Emails (`UD-014`):**
   * Both Registration and Forgot Password dispatch a clean, white-card transactional HTML email via `nodemailer` SMTP featuring the **Mad Max Gym** crest, bold action heading, personalized greeting, a centered dashed-border pill displaying the spaced 6-digit OTP code (e.g., `6 3 2 1 7 8`), expiration/security disclaimer, and `"Mad Max Gym Transactional Mailer"` footer.
4. **4-Role Hierarchy & Strict Separation of Abilities (`UD-005`):**
   * `ADMIN` (Full System/IT Control) $\to$ Lands on `/dashboard`; manages `ADMIN`, `OWNER`, and `STAFF` accounts + system/SMTP config.
   * `OWNER` (Almost Full Business Control) $\to$ Lands on `/dashboard`; manages `STAFF` accounts (cannot create/edit `ADMIN` or `OWNER` accounts), plans, members, QR attendance, and receives **Owner In-App Notifications**.
   * `STAFF` (Semi-Access / Front Desk) $\to$ Lands on `/members`; handles member operations and QR scanning; blocked from `/staff` and `/settings`.
   * `MEMBER` (External Registration & Member Portal) $\to$ Lands on `/member-portal` (Dedicated Member Landing Portal); blocked from all backoffice routes.

---

## 2. 4-Role Permission Matrix for Feature 01

| Capability / Screen / Action | `ADMIN` | `OWNER` | `STAFF` | `MEMBER` | Public (Unauthenticated) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Sign In Page (`/login`)** | Yes | Yes | Yes | Yes | Yes |
| **Public Member Registration Page (`/register` + Email OTP)** | Redirects to `/dashboard` | Redirects to `/dashboard` | Redirects to `/members` | Redirects to `/member-portal` | **Yes (Creates `MEMBER`)** |
| **Forgot Password Page (`/forgot-password` + Email OTP)** | Yes | Yes | Yes | Yes | **Yes** |
| **Post-Login Default Landing Route** | `/dashboard` | `/dashboard` | `/members` | `/member-portal` | N/A |
| **View Team / Staff Directory (`/staff`)** | **Yes (All Roles)** | **Yes (Views Team, Manages `STAFF`)** | No (`HTTP 403` / Redirect) | No (`HTTP 403` / Redirect) | No (Redirect `/login`) |
| **Create / Edit / Deactivate `ADMIN` or `OWNER` Account** | **Yes (`StaffDrawer`)** | **No (`HTTP 403`)** | No | No | No |
| **Create / Edit / Reset Password / Deactivate `STAFF` Account** | **Yes (`StaffDrawer`)** | **Yes (`StaffDrawer`)** | No | No | No |
| **Self-Deactivation or Self-Demotion** | **Blocked (`HTTP 400`)** | **Blocked (`HTTP 400`)** | N/A | N/A | N/A |

---

## 3. Transactional Email SMTP OTP Message Specification (`UD-014`)

Every OTP email dispatched by `email.service.js` via `nodemailer` SMTP must strictly match the approved transactional card layout:

### 3.1. Email Layout & Visual Structure
* **Outer Canvas:** Light neutral surface (`#F8FAFC`), centered white card (`max-width: 520px`, `background: #FFFFFF`, `border: 1px solid #E5E7EB`, `border-radius: 12px`, `padding: 36px 32px`).
* **Brand Header:** Centered **Mad Max Gym** shield & barbell icon + bold brand wordmark (`Mad Max Gym`).
* **Centered 6-Digit OTP Display Box:**
  * Container: `background: #F1F5F9`, `border: 1px dashed #CBD5E1`, `border-radius: 8px`, `padding: 16px 28px`, centered horizontally.
  * Typography: `font-family: 'Geist Mono', 'Roboto Mono', monospace`, `font-size: 28px`, `font-weight: 800`, `letter-spacing: 0.35em` (renders spaced digits: **`6 3 2 1 7 8`**), color `#2563EB` (Royal Blue).
* **Footer Divider & Signature:** `1px solid #F1F5F9` horizontal divider above centered muted footer caption (`12px`, `#94A3B8`): **`Mad Max Gym Transactional Mailer`**.

### 3.2. Exact Email Content Variants

| Email Property | Variant A: Public Member Registration OTP (`purpose_code = 'REGISTRATION'`) | Variant B: Forgot Password Reset OTP (`purpose_code = 'PASSWORD_RESET'`) |
| :--- | :--- | :--- |
| **From Header** | `Mad Max Gym <no-reply@madmaxgym.com>` (or configured `SMTP_FROM`) | `Mad Max Gym <no-reply@madmaxgym.com>` (or configured `SMTP_FROM`) |
| **Email Subject** | `Mad Max Gym - Email Verification Code` | `Mad Max Gym - Password Reset Verification Code` |
| **Card Title (`H1`)** | **`Verify Your Email Address`** | **`Reset Your Password`** |
| **Greeting** | `Hello {first_name},` | `Hello {first_name},` |
| **Instruction Body** | `Welcome to Mad Max Gym! Use the following 6-digit One-Time Password (OTP) to verify your email address and activate your member account:` | `You requested to reset your password. Use the following 6-digit One-Time Password (OTP) to verify your request and set a new password:` |
| **OTP Code Box** | **`{D1} {D2} {D3} {D4} {D5} {D6}`** *(e.g., `6 3 2 1 7 8`)* | **`{D1} {D2} {D3} {D4} {D5} {D6}`** *(e.g., `6 3 2 1 7 8`)* |
| **Expiry & Disclaimer** | `This code will expire in 10 minutes. If you did not make this request, you can safely ignore this email.` | `This code will expire in 10 minutes. If you did not make this request, you can safely ignore this email.` |
| **Footer Caption** | `Mad Max Gym Transactional Mailer` | `Mad Max Gym Transactional Mailer` |

---

## 4. User Stories, Field Validations, States & Acceptance Criteria

---

### `US-AUTH-01`: Multi-Role Email & Password Login with Eye Toggle, Rate Limiting & Role-Specific Landing Redirect

* **User Story:**  
  *As an Admin, Owner, Staff member, or Gym Member, I want to sign in on Web or Ionic Mobile using my email address and password—with an interactive eye icon to toggle password visibility—so that I am authenticated securely and routed directly to my role's dedicated workspace or Member Portal.*

* **Pages & Components Involved:**
  * **Page:** `LoginPage` (`/login`)
  * **Navigation Links on Page:** `"Forgot password?"` (navigates to `/forgot-password` page) and `"New Member? Create an Account"` (navigates to `/register` page).

* **Field Validation Rules (`LoginPage`):**
  | Field | Type | Constraints & Validation Rules | Exact Humanized Validation Error Message |
  | :--- | :--- | :--- | :--- |
  | `email` | `string` | **Required.** Trimmed, lowercase normalized, max `255` chars, standard email regex (`^[^\s@]+@[^\s@]+\.[^\s@]+$`). | *"Please enter a valid email address (e.g., athlete@madmaxgym.com)."* |
  | `password` | `string` | **Required.** Cannot be empty or whitespace-only. | *"Please enter your password."* |

* **UI States Matrix (`US-AUTH-01`):**
  * **Inline Error States:** Red input border (`border-rose-500`) + error message below `email` or `password` when empty/malformed.
  * **Banner Error State (`HTTP 401 Invalid Credentials`):** *"Invalid email or password. Please verify your credentials."*
  * **Banner Error State (`HTTP 403 Account Deactivated`):** *"This account has been deactivated. Please contact the gym owner or administrator."*
  * **Warning State (`Unverified Member Email`):** If a `MEMBER` attempts to log in while `is_email_verified = false`, the backend sends a fresh 6-digit Registration OTP email, displays a warning toast *"Your email address is not yet verified. We sent a 6-digit verification code to {email}."*, and transitions the user to the OTP verification step.
  * **Warning State (`HTTP 429 Rate Limit Lockout`):** *"Too many failed login attempts from this IP address. Please wait 15 minutes before trying again."*
  * **Success Toast:** *"Welcome back to Mad Max Gym, {first_name}!"*

* **Behavioral Acceptance Criteria (`US-AUTH-01`):**
  * **AC-01.1 (Form Layout):** The `/login` page displays the **Mad Max Gym** crest (`mad-max-logo.svg`), inputs for `Email Address *` and `Password *` (with red required asterisks `*`), an interactive **eye icon** inside the password field, a `"Forgot password?"` link to `/forgot-password`, a primary tactile Royal Blue `Sign In` button, and a `"New Member? Register Here"` link to `/register`.
  * **AC-01.2 (Password Eye Toggle):** Clicking the eye icon toggles the password input between `type="password"` and `type="text"` without losing focus or cursor position.
  * **AC-01.3 (Client-Side Validation):** Submitting an empty/malformed email or blank password blocks the API request and displays the exact field validation message inline.
  * **AC-01.4 (Invalid Credentials & Deactivated Guard):** Submitting wrong credentials returns `HTTP 401` (*"Invalid email or password. Please verify your credentials."*); submitting credentials for an account with `is_active = false` returns `HTTP 403` (*"This account has been deactivated. Please contact the gym owner or administrator."*).
  * **AC-01.5 (Unverified Member Intercept):** If a user with `role_code = 'MEMBER'` and `is_email_verified = false` submits valid credentials, the system dispatches a new 6-digit Registration OTP email (`Mad Max Gym - Email Verification Code`), shows the warning toast, and opens the 6-digit OTP verification step on `/register`.
  * **AC-01.6 (Failed-Attempt Rate Limiter):** After 5 failed login attempts (`HTTP >= 400`) within a 15-minute window from the same IP (`skipSuccessfulRequests: true`), subsequent attempts return `HTTP 429` with the lockout warning banner.
  * **AC-01.7 (4-Role Post-Login Redirect):** Upon successful authentication:
    * `ADMIN` $\to$ Redirects to `/dashboard` (Admin System & Analytics Dashboard).
    * `OWNER` $\to$ Redirects to `/dashboard` (Owner Analytics & Notification Dashboard).
    * `STAFF` $\to$ Redirects to `/members` (Front-Desk Members & QR Scanner Workspace).
    * `MEMBER` $\to$ Redirects to `/member-portal` (Dedicated Member Landing Portal).

---

### `US-AUTH-02`: External Public Member Self-Registration Page (`/register`) with Structured Name Fields & Email SMTP 6-Digit OTP Verification

* **User Story:**  
  *As a prospective gym member outside the system, I want to register on a public registration page using my first name, optional middle name, last name, contact details, and password—and verify my email address using a 6-digit OTP sent via Email SMTP—so that my member profile (`MEM-YYYY-XXXX`) and personal QR code are activated and I can access the Member Portal.*

* **Pages & Views Involved:**
  * **Page:** `PublicRegisterPage` (`/register`) with a 2-step progressive flow on the page:
    * **Step 1 (`Account & Profile Details Form`):** Collects `first_name *`, `middle_name` (optional), `last_name *`, `email *`, `phone *`, `gender_code *`, `birth_date` (optional), `password *` (eye toggle), and `confirm_password *` (eye toggle).
    * **Step 2 (`6-Digit Email OTP Verification View`):** Displays the target email address, 6 auto-advancing numeric digit boxes (`tabular-nums`), a live `10:00` expiration countdown badge, a `60s` `"Resend OTP"` cooldown button, a `"Change Email / Back"` link, and (in local dev mode when SMTP is unconfigured) a Dev SMTP Email Preview drawer/banner.

* **Field Validation Rules (`PublicRegisterPage` — Step 1 & Step 2):**
  | Field | Type | Constraints & Validation Rules | Exact Humanized Validation Error Message |
  | :--- | :--- | :--- | :--- |
  | `first_name` | `string` | **Required.** Trimmed length between `2` and `50` characters. | *"First name is required and must be between 2 and 50 characters."* |
  | `middle_name` | `string` | **Optional.** Trimmed length max `50` characters (nullable/empty string allowed). | *"Middle name cannot exceed 50 characters."* |
  | `last_name` | `string` | **Required.** Trimmed length between `2` and `50` characters. | *"Last name is required and must be between 2 and 50 characters."* |
  | `email` | `string` | **Required.** Valid email format, max `255` chars, unique (case-insensitive) in `users`. | *"Please enter a valid email address."* / *"An account with this email address is already registered."* |
  | `phone` | `string` | **Required.** Normalized PH mobile format (`09XXXXXXXXX` or `+639XXXXXXXXX`, 11–13 chars), unique in `members`. | *"Please enter a valid 11-digit mobile number (e.g., 09171234567)."* / *"A member with this phone number is already registered."* |
  | `gender_code` | `string` | **Required.** Must exist in `genders(code)`: `'MALE'`, `'FEMALE'`, `'NON_BINARY'`, `'PREFER_NOT_TO_SAY'`. | *"Please select a gender option."* |
  | `birth_date` | `date` | **Optional.** Valid past calendar date (`YYYY-MM-DD`), age $\ge 12$ years. | *"Please enter a valid birth date (member must be at least 12 years old)."* |
  | `password` | `string` | **Required.** `8–72` characters, must contain at least 1 uppercase letter (`A–Z`), 1 lowercase letter (`a–z`), and 1 special character (`!@#$%^&*...`). | *"Password must be at least 8 characters long and include at least 1 uppercase letter, 1 lowercase letter, and 1 special character."* |
  | `confirm_password` | `string` | **Required.** Must exactly match `password`. | *"Passwords do not match."* |
  | `otp_code` | `string` | **Required (Step 2).** Exact 6 numeric digits (`^\d{6}$`). | *"Please enter the complete 6-digit verification code."* |

* **UI States Matrix (`US-AUTH-02`):**
  * **Error State (`HTTP 409 Duplicate Email / Phone`):** Highlights `email` or `phone` field and displays exact duplicate error message.
  * **Error State (`HTTP 400 Invalid OTP`):** Shakes 6-digit OTP boxes, highlights in red, and displays: *"Invalid 6-digit OTP code. You have {X} attempt(s) remaining."*
  * **Error State (`HTTP 400 Expired OTP`):** *"This OTP code has expired (10-minute limit). Please click 'Resend Code' to receive a new OTP."*
  * **Error State (`HTTP 429 Max 5 OTP Attempts Exceeded`):** *"Maximum verification attempts (5) reached for this code. Please click 'Resend Code' to generate a new 6-digit OTP."*
  * **Warning State (`60s Resend Cooldown`):** Disables `Resend Code` button during countdown and displays: *"You can request a new code in {SS}s."*
  * **Warning / Info State (`Dev Mode SMTP Fallback`):** When `SMTP_HOST` is not configured in local development, displays an interactive info banner: *"Dev Mode: SMTP not configured. Preview OTP: {632178} (Click to View Email Template)."*
  * **Success Toast (Step 1 $\to$ Step 2):** *"Verification code sent to {email}. Please check your inbox."*
  * **Success Toast (Step 2 Verified):** *"Email verified! Welcome to Mad Max Gym, {first_name} {last_name} ({MEM-YYYY-XXXX})."*

* **Behavioral Acceptance Criteria (`US-AUTH-02`):**
  * **AC-02.1 (Structured Name Inputs):** The `/register` page renders separate inputs for `First Name *` (required), `Middle Name` (optional, without asterisk), and `Last Name *` (required).
  * **AC-02.2 (Transactional Registration OTP Email Delivery):** Upon valid Step 1 submission, the backend creates/updates the unverified `MEMBER` record (`is_email_verified = false`), stores a `bcryptjs`-hashed 6-digit OTP in `otp_verifications` (`purpose_code = 'REGISTRATION'`, `expires_at = NOW() + INTERVAL '10 minutes'`, `attempts = 0`, `max_attempts = 5`), and sends an HTML email via `nodemailer` SMTP with:
    * **Subject:** `Mad Max Gym - Email Verification Code`
    * **Heading:** `Verify Your Email Address`
    * **Greeting:** `Hello {first_name},`
    * **Body:** `Welcome to Mad Max Gym! Use the following 6-digit One-Time Password (OTP) to verify your email address and activate your member account:`
    * **Spaced 6-Digit Code Box:** `{D1} {D2} {D3} {D4} {D5} {D6}` inside a centered dashed-border box
    * **Expiry Notice:** `This code will expire in 10 minutes. If you did not make this request, you can safely ignore this email.`
    * **Footer:** `Mad Max Gym Transactional Mailer`
  * **AC-02.3 (6-Digit OTP Input Ergonomics):** Step 2 renders 6 individual single-digit inputs that auto-advance focus on digit entry, support backspace navigation, and allow pasting a full 6-digit code from the email clipboard.
  * **AC-02.4 (Atomic Member Activation & Owner Notification on Valid OTP):** When the user submits the matching 6-digit OTP within 10 minutes and $\le 5$ attempts:
    1. Marks `otp_verifications.consumed_at = NOW()` and `users.is_email_verified = true`.
    2. Atomically generates the member's unique `member_code` (`MEM-YYYY-XXXX` via `nextval('member_code_seq')`) and QR token (`qr_token`) in the `members` table.
    3. Inserts an **In-App Notification** for the `OWNER` role (`type_code = 'NEW_MEMBER_REGISTERED'`, title: *"New Member Registered"*, message: *"{first_name} {last_name} ({MEM-YYYY-XXXX}) completed email OTP verification."*).
    4. Issues a signed JWT token and redirects the newly verified member directly to `/member-portal`.

---

### `US-AUTH-03`: Dedicated Forgot Password Page (`/forgot-password`) with Email SMTP 6-Digit OTP Verification & Password Reset

* **User Story:**  
  *As any registered user (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`) who forgot my password, I want to navigate to a dedicated Forgot Password page (`/forgot-password`), receive a 6-digit verification code via Email SMTP, and set a new password so that I can recover access to my account securely.*

* **Pages Involved (`UD-014`):**
  * **Dedicated Page:** `ForgotPasswordPage` (`/forgot-password`) — rendered as a standalone full-page 3-step progressive view (not a modal):
    * **Step 1 (`Request Reset Code`):** Input for `Registered Email Address *` + `Send 6-Digit Reset Code` CTA + `"Back to Sign In"` link.
    * **Step 2 (`Verify 6-Digit OTP & Set New Password`):** 6-digit auto-advancing OTP input grid (`tabular-nums`), live `10:00` countdown timer, `60s` `"Resend Code"` button, `New Password *` (with eye toggle), `Confirm New Password *` (with eye toggle), and `Reset Password` CTA.
    * **Step 3 (`Password Reset Complete`):** High-contrast emerald confirmation card on the `/forgot-password` page with a `Return to Sign In` button routing to `/login`.

* **Field Validation Rules (`ForgotPasswordPage`):**
  | Field | Type | Constraints & Validation Rules | Exact Humanized Validation Error Message |
  | :--- | :--- | :--- | :--- |
  | `email` | `string` | **Required (Step 1).** Valid email format; must match an existing record in `users(email)`. | *"Please enter a valid email address."* / *"No registered account found for '{email}'. Please check the spelling."* |
  | `otp_code` | `string` | **Required (Step 2).** Exact 6 numeric digits (`^\d{6}$`), unexpired ($\le 10$ min), $\le 5$ attempts. | *"Please enter the complete 6-digit verification code."* / *"Invalid 6-digit OTP code. You have {X} attempt(s) remaining."* |
  | `new_password` | `string` | **Required (Step 2).** `8–72` characters, must include at least 1 uppercase letter (`A–Z`), 1 lowercase letter (`a–z`), and 1 special character (`!@#$%^&*...`). | *"Password must be at least 8 characters long and include at least 1 uppercase letter, 1 lowercase letter, and 1 special character."* |
  | `confirm_password` | `string` | **Required (Step 2).** Must exactly match `new_password`. | *"Passwords do not match."* |

* **UI States Matrix (`US-AUTH-03`):**
  * **Error State (`HTTP 404 Email Not Found`):** *"No registered account found for '{email}'. Please check the spelling."*
  * **Error State (`HTTP 403 Deactivated Account`):** *"This account has been deactivated and cannot reset its password. Please contact the administrator."*
  * **Error State (`HTTP 400 Invalid / Expired / Locked OTP`):** Displays exact remaining attempts count, 10-minute expiration message, or 5-attempt lockout message.
  * **Warning State (`60s Resend Cooldown & HTTP 429 Rate Limit`):** Shows 60-second resend timer or 15-minute IP rate-limit warning banner.
  * **Success Toast (Step 1 $\to$ Step 2):** *"A 6-digit password reset code has been sent to {email}."*
  * **Success Toast (Step 2 $\to$ Step 3):** *"Your password has been reset successfully. You may now sign in."*

* **Behavioral Acceptance Criteria (`US-AUTH-03`):**
  * **AC-03.1 (Dedicated `/forgot-password` Page Route):** Clicking `"Forgot password?"` on `/login` navigates the browser/mobile router to the standalone `/forgot-password` page (`ForgotPasswordPage`).
  * **AC-03.2 (Transactional Password Reset OTP Email Delivery):** Submitting a valid, active registered email in Step 1 invalidates any prior unused `'PASSWORD_RESET'` OTPs for that user, stores a new `bcryptjs`-hashed 6-digit OTP in `otp_verifications` (`purpose_code = 'PASSWORD_RESET'`, `expires_at = NOW() + INTERVAL '10 minutes'`), and dispatches an HTML email via `nodemailer` SMTP matching the reference screenshot (`UD-014`):
    * **Subject:** `Mad Max Gym - Password Reset Verification Code`
    * **Heading:** `Reset Your Password`
    * **Greeting:** `Hello {first_name},`
    * **Body:** `You requested to reset your password. Use the following 6-digit One-Time Password (OTP) to verify your request and set a new password:`
    * **Spaced 6-Digit Code Box:** `{D1} {D2} {D3} {D4} {D5} {D6}` (e.g., `6 3 2 1 7 8`) inside the centered dashed-border box
    * **Expiry Notice:** `This code will expire in 10 minutes. If you did not make this request, you can safely ignore this email.`
    * **Footer:** `Mad Max Gym Transactional Mailer`
  * **AC-03.3 (Atomic OTP Verification & Password Hash Update):** Submitting the valid 6-digit OTP and matching `new_password` in Step 2 marks the OTP `consumed_at = NOW()`, updates `users.password_hash` (`bcryptjs`, $\ge 10$ rounds), records an entry in `audit_logs`, transitions the page to Step 3 (`Password Reset Complete`), and shows the success toast.

---

### `US-AUTH-04`: 4-Role Reference-Driven RBAC (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`) & Adaptive Navigation Guards

* **User Story:**  
  *As a system administrator and gym owner, I want role permissions strictly driven by the `roles(code)` reference table (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`) across both frontend route guards and backend API middlewares so that each role only accesses its authorized pages and actions.*

* **Pages & Layout Shells Involved:**
  * `AppShell` (Backoffice collapsible sidebar layout for `ADMIN`, `OWNER`, `STAFF`).
  * `MemberPortalShell` (Dedicated Member Portal layout for `MEMBER`).
  * `ProtectedRoute` guard component (shared across Web `frontend/` and Ionic Mobile `mobile/`).

* **UI States Matrix (`US-AUTH-04`):**
  * **Warning Toast (Unauthorized Route Navigation):** *"Access restricted: Your role ({ROLE}) does not have permission to view that page."* (automatically redirects user to their role's default home route).
  * **API Error Envelope (`HTTP 403 Forbidden`):** *"Forbidden: Your role ({ROLE}) is not authorized to perform this action."*

* **Behavioral Acceptance Criteria (`US-AUTH-04`):**
  * **AC-04.1 (Reference Table `code` vs. User-Friendly `description`):** The `roles` lookup table stores `code VARCHAR(30) PRIMARY KEY` (for internal business logic: `'ADMIN'`, `'OWNER'`, `'STAFF'`, `'MEMBER'`) and a user-friendly `description VARCHAR(100) NOT NULL` (for UI display: `'Administrator'`, `'Gym Owner'`, `'Front Desk Staff'`, `'Gym Member'`). All UI dropdowns, role badges, and warning messages render the user-friendly `description`—never raw database codes or internal labels like `"Semi-Access"` or `"Almost Full Access"`.
  * **AC-04.2 (Understandable Sidebar Navigation & Role Filtering):**
    * The backoffice sidebar renders clear, user-friendly menu items without route paths or technical jargon:
      * **Dashboard**
      * **Members**
      * **Membership Plans**
      * **Attendance**
      * **Staff Management** *(visible to Administrator and Gym Owner only)*
      * **Settings** *(visible to Administrator and Gym Owner only)*
    * `MEMBER` users are strictly confined to `/member-portal` and never render the backoffice `AppShell` sidebar.
  * **AC-04.3 (Route Guard Intercept & Redirect):** Any manual URL navigation to an unauthorized route triggers a humanized warning toast (*"Access restricted: Your role does not have permission to view that page."*) and redirects to the role's default home page.

---

### `US-AUTH-05`: Backoffice Team Management (`StaffDrawer` — 540px) with Structured Name Fields, `ADMIN` vs. `OWNER` Hierarchy & Self-Lockout Guard

* **User Story:**  
  *As an Admin or Owner, I want to create, edit, reset passwords for, and activate/deactivate backoffice accounts inside a 540px slide-in drawer using `first_name` (required), `middle_name` (optional), and `last_name` (required)—while enforcing that Owners can only manage `STAFF` accounts and Admins can manage `ADMIN`, `OWNER`, and `STAFF` accounts—so that team access is governed safely.*

* **Pages, Drawers & Modals Involved:**
  * **Page:** `StaffManagementPage` (`/staff`) — KPI summary strip, search input, role filter pills (`All`, `Admin`, `Owner`, `Staff`), shimmer skeleton table loader, `Name` column with trailing in-column `KebabMenu` (`⋮`) dropdown trigger, email, role badge, status badge (`ACTIVE` / `INACTIVE`), and last login timestamp.
  * **Drawer:** `StaffDrawer` (`max-w-[540px]` right slide-in drawer with title, descriptive purpose subtitle, and `first_name *`, `middle_name`, `last_name *`, `email *`, `role_code *`, `password *` [on create], and `is_active` toggle).
  * **Modals:**
    * `ResetPasswordModal` — Direct password reset dialog with eye-icon visibility toggles for `New Password *` and `Confirm New Password *`.
    * `DeactivateAccountModal` — Centered confirmation modal before deactivating an active account.
    * `DirtyGuardModal` — Centered unsaved-changes confirmation modal (`z-[70]`) triggered when closing a dirty `StaffDrawer` via `Esc`, backdrop click, or `Cancel`.

* **Field Validation Rules (`StaffDrawer` & `ResetPasswordModal`):**
  | Field | Type | Constraints & Validation Rules | Exact Humanized Validation Error Message |
  | :--- | :--- | :--- | :--- |
  | `first_name` | `string` | **Required.** Trimmed length between `2` and `50` characters. | *"First name is required and must be between 2 and 50 characters."* |
  | `middle_name` | `string` | **Optional.** Trimmed length max `50` characters (nullable). | *"Middle name cannot exceed 50 characters."* |
  | `last_name` | `string` | **Required.** Trimmed length between `2` and `50` characters. | *"Last name is required and must be between 2 and 50 characters."* |
  | `email` | `string` | **Required.** Valid email format, max `255` chars, unique (case-insensitive) in `users`. | *"Please enter a valid email address."* / *"An account with this email address already exists."* |
  | `role_code` | `string` | **Required.** Dropdown displays `roles.description` (`Front Desk Staff`, `Gym Owner`, `Administrator`) while submitting `roles.code` (`'STAFF'`, `'OWNER'`, `'ADMIN'`). If caller is `OWNER`, only `'STAFF'` (`Front Desk Staff`) is allowed. | *"Please select a valid role."* / *"Only an Administrator can create or modify Gym Owner and Administrator accounts."* |
  | `password` | `string` | **Required on Create & Reset.** `8–72` chars, must include at least 1 uppercase letter (`A–Z`), 1 lowercase letter (`a–z`), and 1 special character (`!@#$%^&*...`). | *"Password must be at least 8 characters long and include at least 1 uppercase letter, 1 lowercase letter, and 1 special character."* |
  | `is_active` | `boolean` | **Required.** Boolean (`true` / `false`). Cannot set `false` on own authenticated user ID. | *"You cannot deactivate or demote your own active account."* |

* **UI States Matrix (`US-AUTH-05`):**
  * **Error State (Duplicate Email):** *"An account with this email address already exists."*
  * **Error State (Owner Hierarchy Restriction):** *"Only an Administrator can create or modify Gym Owner and Administrator accounts."*
  * **Error State (Self-Lockout Guard):** *"You cannot deactivate or demote your own active account."*
  * **Error State (`ResetPasswordModal` Validation):** *"Password must be at least 8 characters long and include at least 1 uppercase letter, 1 lowercase letter, and 1 special character."* / *"Passwords do not match."*
  * **Warning Modal (`DirtyGuardModal`):** *"You have unsaved changes. Are you sure you want to discard them?"* (`Keep Editing` vs. `Discard Changes`).
  * **Warning Modal (`DeactivateAccountModal`):** *"Deactivating {first_name} {last_name} ({Role Description}) will immediately block them from signing in. Do you want to proceed?"*
  * **Success Toasts:**
    * Create: *"Account created for {first_name} {last_name} ({Role Description})."*
    * Edit: *"Account details updated for {first_name} {last_name}."*
    * Reset Password: *"Password updated successfully for {first_name} {last_name}."*
    * Status Toggle: *"Account for {first_name} {last_name} is now {Active / Inactive}."*

* **Behavioral Acceptance Criteria (`US-AUTH-05`):**
  * **AC-05.1 (`Name` Column Header, User-Friendly `Role` Description & First-Column Kebab Dropdown Menu):** The `/staff` table renders the first column header as **`Name`**, displaying the formatted full name (`{first_name} {middle_name?} {last_name}`) on the left and the in-column **Kebab icon button (`⋮`)** at the trailing right edge of the `Name` cell. Clicking `⋮` opens a floating dropdown menu with `Edit Details`, `Reset Password`, and `Deactivate Account`. Subsequent columns display `Email Address`, `Role` (showing the friendly `roles.description`: `Administrator`, `Gym Owner`, `Front Desk Staff`), `Status`, and `Last Login`.
  * **AC-05.2 (540px `StaffDrawer` & Dirty Guard):** Clicking `+ Add Staff Account` or `Edit Details` opens the 540px `StaffDrawer` containing separate inputs for `First Name *`, `Middle Name` (optional), `Last Name *`, `Email Address *`, `Role *` (displaying friendly `roles.description`), and `Initial Password *` (with eye-icon toggle and the 8-char + upper + lower + special char rule). Attempting to close the drawer after modifying any field triggers `DirtyGuardModal`.
  * **AC-05.3 (`ResetPasswordModal` Eye Toggle & Password Qualification Validation):** Clicking `Reset Password` in a row's Kebab menu opens `ResetPasswordModal` containing `New Password *` and `Confirm New Password *`—both equipped with interactive eye-icon visibility toggles (`type="password"` $\leftrightarrow$ `type="text"`) and enforcing the exact password qualification rule (minimum 8 characters, at least 1 uppercase letter, 1 lowercase letter, and 1 special character).
  * **AC-05.4 (`ADMIN` vs. `OWNER` Hierarchy & Self-Lockout Guard):**
    * When logged in as `ADMIN` (`Administrator`), the `Role *` dropdown in `StaffDrawer` displays `Front Desk Staff`, `Gym Owner`, and `Administrator`.
    * When logged in as `OWNER` (`Gym Owner`), the `Role *` dropdown in `StaffDrawer` displays `Front Desk Staff` only, and modification actions on `Administrator` and `Gym Owner` rows are protected.
    * Neither `Administrator` nor `Gym Owner` can deactivate or demote their own currently authenticated user account.

---

### `US-AUTH-06`: Session Persistence, Live Token Validation & Strict Sign-Out

* **User Story:**  
  *As an authenticated user on Web or Ionic Mobile, I want my active screen preserved across page refreshes and my session immediately cleared when I click Log Out (or if my account is deactivated), ensuring seamless navigation and zero unauthorized data exposure.*

* **Behavioral Acceptance Criteria (`US-AUTH-06`):**
  * **AC-06.1 (Unified Storage Keys):** Session state is persisted in `localStorage` under `gym_auth_token`, `gym_auth_user`, and `gym_active_screen`, while collapsible sidebar state persists independently under `mm_sidebar_collapsed`.
  * **AC-06.2 (Boot Validation & Deactivation Kickout):** On application load, `GET /api/v1/auth/me` validates the JWT against the live database. If the token is expired or `users.is_active = false`, storage is cleared, the user is redirected to `/login`, and a warning toast displays: *"Your session has expired or your account status changed. Please sign in again."*
  * **AC-06.3 (Strict Sign-Out):** Clicking `Log Out` in the sidebar footer, header, or mobile menu immediately clears `gym_auth_token`, `gym_auth_user`, and `gym_active_screen`, redirects to `/login`, and shows a toast: *"You have been signed out safely."*
