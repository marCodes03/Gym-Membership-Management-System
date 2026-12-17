# Product Backlog & Future Enhancements (`backlog.md`)

This document tracks features, capabilities, and enhancements that have been **banked for future releases** of the **Gym Membership Management System** so that the active sprints remain focused and clean while preserving architectural foresight.

> **Cross-Reference:** See [`decisions.md`](./decisions.md) (`UD-017`) for the decision record establishing this backlog.

---

## Backlog Items Index

| Backlog ID | Date Banked | Module / Area | Feature Title | Target Priority | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [**BL-001**](#bl-001-visitsession-based-membership-packs-session_pack) | 2026-11-22 | Feature 02 (`Membership Plans`) & Feature 04 (`QR Attendance`) | Visit / Session-Based Membership Packs (e.g., 10-Visit Pack with Atomic Session Deduction & Expiry Window) | Post-MVP / Phase 2 | Banked |

---

## Detailed Backlog Specifications

### BL-001: Visit / Session-Based Membership Packs (`SESSION_PACK`)
* **Date Banked**: 2026-11-22 (`UD-017`)
* **Related Active Modules**:
  * `02-dynamic-membership-plans` (currently scoped to pure **Duration-Based Access Plans** in days: *Day Access, Week Access, Month Access, 90-Days Access*, + custom day durations).
  * `04-two-way-qr-attendance` (QR attendance scan validation).
* **Proposed Scope When Activated**:
  1. **Reference Table (`plan_types`):** Introduce `code VARCHAR(30) PRIMARY KEY` (`'DURATION_ACCESS'`, `'SESSION_PACK'`) with user-friendly `description` (`'Time-Based Access'`, `'Visit / Session Pack'`).
  2. **Plan Fields:** Add `included_sessions INTEGER` (e.g., `10` visits or `20` visits) alongside `duration_days` (validity window in days, e.g., valid for `90` days).
  3. **Subscription Tracking:** Track `remaining_sessions INTEGER` on `member_subscriptions`.
  4. **QR Attendance Deduction:** Upon a valid Two-Way QR Attendance scan (Staff scans Member QR or Member scans Static Gym Venue QR), atomically decrement `remaining_sessions` by `1` (`FOR UPDATE`) and mark the subscription `EXPIRED` when `remaining_sessions` reaches `0` or `end_date` passes.
