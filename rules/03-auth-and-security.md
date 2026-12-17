# Rule 03: Authentication, 4-Role RBAC, Public Registration & Email SMTP OTP

> **Mandatory Reference:** This document governs user authentication, public member registration, Email SMTP 6-digit OTP verification, 4-role access control (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`), rate limiting, and session persistence across Web (`frontend/`) and Ionic Mobile (`mobile/`).

---

## 1. Authentication & Credential Rules
* **Login Identifier:** Authentication is strictly **Email Address + Password** across all 4 roles (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`).
* **PasswordVisibility Toggle:** All password inputs (Login, Public Member Registration, Forgot Password OTP Reset, Staff/Owner Creation, and Reset Password Modal) must include an interactive eye-icon toggle (`type="password"` $\leftrightarrow$ `type="text"`).
* **Password Hashing & Qualification Policy (`UD-016`):**
  * **Mandatory Password Qualification:** Minimum **8 characters**, must contain at least **1 lowercase letter (`a–z`)**, **1 uppercase letter (`A–Z`)**, and **1 special character (`!@#$%^&*...`)**.
  * Exact validation error message: *"Password must be at least 8 characters long and include at least 1 uppercase letter, 1 lowercase letter, and 1 special character."*
  * Hashed using `bcryptjs` with salt rounds $\ge 10$.
  * Plaintext passwords must never be stored in the database, returned in API responses, or written to logs.

---

## 2. Email SMTP OTP Verification (Public Registration & Forgot Password)
Both **Public Member Self-Registration** and **Forgot Password Recovery** use a 6-digit numeric One-Time Password (OTP) sent via Email SMTP (`nodemailer`):

1. **Public Member Registration Flow (`/register`):**
   * Anyone outside the system can open the Public Registration page on Web or Ionic Mobile and submit their Full Name, Email Address, Phone Number, Gender, Date of Birth (optional), and Password.
   * The system creates an unverified member user (`is_email_verified = false`), generates a 6-digit numeric OTP, hashes and stores it in `otp_verifications` (`purpose_code = 'REGISTRATION'`, `expires_at = NOW() + INTERVAL '10 minutes'`), and sends the OTP email via SMTP.
   * Once the member enters the valid 6-digit OTP:
     * `is_email_verified` flips to `true`.
     * An atomic Member Code (`MEM-YYYY-XXXX`) and personal **Member QR Token** are assigned.
     * An **In-App Notification** (`NEW_MEMBER_REGISTERED`) is automatically dispatched to the `OWNER`.
     * The member is signed in directly to their dedicated **Member Landing Portal**.
2. **Forgot Password with Email OTP Flow (`/forgot-password`):**
   * Any registered user (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`) can enter their email address to request a password reset OTP (`purpose_code = 'PASSWORD_RESET'`, 10-minute expiry).
   * The user enters the 6-digit OTP + New Password (with eye toggle) to reset their password securely.
3. **OTP Security & Dev Fallback Safeguards:**
   * **Expiry:** 10 minutes from generation.
   * **Brute-Force Guard:** Maximum 5 failed verification attempts per OTP before invalidating the code.
   * **Resend Cooldown:** 60-second cooldown between OTP resend requests.
   * **Server-Side `.env` SMTP Only (Never Exposed in UI — `UD-024`):** Uses `nodemailer` configured strictly via server-side environment variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` in `backend/.env`). Never expose SMTP credentials, hosts, or app passwords in any frontend UI screen, database table, or API response. When running in local development/test mode without live SMTP credentials configured in `.env`, the backend logs the 6-digit OTP to the server console so local testing never blocks.

---

## 3. 4-Role Reference-Driven RBAC (`ADMIN`, `OWNER`, `STAFF`, `MEMBER`)
* **Natural Code Primary Key:** Roles are stored in the `roles` lookup table (`code VARCHAR(30) PRIMARY KEY`).
* **Strict Separation of Abilities Across the 4 Roles:**

| Capability / Module | `ADMIN` (Full System Access) | `OWNER` (Almost Full Business Access) | `STAFF` (Semi-Access / Front Desk) | `MEMBER` (Member Portal & Mobile) |
| :--- | :---: | :---: | :---: | :---: |
| **Landing Page** | Admin / Analytics Dashboard | Owner Analytics & Notification Dashboard | Front-Desk Members & QR Scanner | Dedicated Member Portal (My QR & Plan) |
| **Manage `OWNER` & `ADMIN` Accounts** | **Yes (Full)** | No (Cannot edit `ADMIN` or other `OWNER`s) | No | No |
| **Manage `STAFF` Accounts** | **Yes** | **Yes (Create, Edit, Reset Password, Deactivate)** | No | No |
| **Gym Profile & Venue QR Settings** | **Yes (Full)** | **Yes (Full)** | No | No |
| **System Audit Logs** | **Yes (Full)** | View Staff Action Notifications | No | No |
| **Membership Plans (*Day, Week, Month, 90-Days, Custom*)** | **Full CRUD + Activate/Deactivate** | **Full CRUD + Activate/Deactivate** | Read-Only (View active plans) | Read-Only (Browse & Request Plan) |
| **Member Profiles & Subscriptions** | **Full CRUD + Approve/Enroll/Renew/Freeze/Cancel** | **Full CRUD + Approve/Enroll/Renew/Freeze/Cancel** | **Register Walk-Ins + Approve/Enroll/Renew/Freeze/Unfreeze** (No Cancel/Delete) | View/Edit Own Profile + Request Plan (`PENDING`) |
| **QR Attendance: Scan Member QR** | **Yes** | **Yes** | **Yes** | No (Displays Own Member QR Pass) |
| **QR Attendance: Scan Static Gym QR** | View/Print/Regenerate Gym QR | View/Print/Regenerate Gym QR | View/Print Gym QR Poster | **Yes (Scans Gym QR to Take Attendance)** |
| **Owner In-App Notifications** | View All System/Owner Notifications | **Primary Recipient (Bell + Feed + Mark Read)** | View Front-Desk Pending Requests Badge | View Own Membership Status Alerts |
| **Membership Analytics Dashboard** | **Yes** | **Yes** | Operational Summary Only | Personal Attendance & Plan Countdown |

* **Defense in Depth:**
  * **Frontend & Ionic Mobile Route Guards:** Intercept unauthorized role navigation and redirect to each role's dedicated landing page (`/dashboard` for `ADMIN` and `OWNER`, `/members` or `/scanner` for `STAFF`, `/member-portal` for `MEMBER`).
  * **Backend Middleware (`requireAuth`, `requireRole`):** Every protected endpoint must verify the Bearer JWT signature, confirm `user.is_active === true` and `user.is_email_verified === true`, and enforce role authorization (`HTTP 403 Forbidden` on mismatch).

---

## 4. Rate Limiting, Session Persistence & Strict Sign-Out
* **Authentication & OTP Rate Limiter:** Apply `express-rate-limit` (max 5 failed attempts per 15-minute sliding window per IP, `skipSuccessfulRequests: true`) to `/api/v1/auth/login`, `/api/v1/auth/register`, `/api/v1/auth/verify-otp`, and `/api/v1/auth/forgot-password`.
* **Active Screen Persistence:** Store the authenticated user's active screen in `localStorage` (`gym_active_screen`) while strictly isolating `MEMBER` routes from backoffice routes (`ADMIN`, `OWNER`, `STAFF`).
* **Prominent Log Out:** Provide a direct `Log Out` action in both the Web shell and Ionic Mobile navigation, clearing JWT tokens and active screen state immediately on sign-out.
