# How to Run — Mad Max Gym Membership Management System

Full-stack multi-platform (**React 18 Web + Ionic React Mobile + Express.js REST API + PostgreSQL 16**) membership lifecycle and Two-Way QR Attendance platform.

---

## 1. Isolated Local Ports

| Service | Container / Dev Process | Local URL / Port |
| :--- | :--- | :--- |
| **PostgreSQL 16** | `mad_max_membership_db` (Docker) | `localhost:5436` (`mad_max_membership`) |
| **Shared Express REST API** | `mad_max_membership_backend` / `backend/` | `http://localhost:4700/api/v1` |
| **React 18 Web App** | `mad_max_membership_web` / `frontend/` | `http://localhost:4701` |
| **Ionic React Mobile App** | `mad_max_membership_mobile` / `mobile/` | `http://localhost:4702` |

---

## 2. Full-Stack Docker Compose (One Command)

```bash
docker compose up --build -d
```

This builds and starts all 4 containers:
- `mad_max_membership_db` (`5436`)
- `mad_max_membership_backend` (`4700`)
- `mad_max_membership_web` (`4701`)
- `mad_max_membership_mobile` (`4702`)

---

## 3. Local Development Mode (Hot Reload)

### Step 1 — Start PostgreSQL 16 via Docker
```bash
docker compose up -d postgres
```

### Step 2 — Run Migrations, Seeds & Start Backend API (`4700`)
```bash
cd backend
npm install
npm run db:setup
npm run dev
```
> **Email SMTP Configuration (`UD-024`):** SMTP credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) are configured strictly inside `backend/.env` and are never exposed in the UI or API. When `SMTP_HOST` is omitted in local development, the 6-digit OTP is logged to the backend console and shown in a development preview box on the OTP screen.

### Step 3 — Start React 18 Web App (`4701`)
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:4701`** in your browser.

### Step 4 — Start Ionic React Mobile App (`4702`)
```bash
cd mobile
npm install
npm run dev
```
Open **`http://localhost:4702`** in your browser (or mobile DevTools viewport `390×844`).

---

## 3. Seeded Demo Accounts (All 4 Roles)

| Role | Display Title | Email | Password | Default Landing Screen |
| :--- | :--- | :--- | :--- | :--- |
| `ADMIN` | Administrator | `admin@madmaxgym.com` | `Admin@2026!` | Dashboard (`/dashboard`) |
| `OWNER` | Gym Owner | `owner@madmaxgym.com` | `Owner@2026!` | Dashboard (`/dashboard`) |
| `STAFF` | Front Desk Staff | `staff@madmaxgym.com` | `Staff@2026!` | Members (`/members`) |
| `MEMBER` | Gym Member | `member@madmaxgym.com` | `Member@2026!` | Member Portal (`/member-portal` / `My Pass`) |

> Quick demo autofill buttons for all 4 roles are included directly on the Web and Mobile Sign-In cards.

---

## 4. Production Builds

```bash
# Web production bundle
cd frontend && npm run build

# Ionic Mobile production bundle (ready for Capacitor iOS / Android sync)
cd mobile && npm run build
```
