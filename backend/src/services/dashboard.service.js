const { query } = require('../config/db');
const { formatFullName, buildManilaPeriodClause } = require('../utils/validators');
const { toIsoDate, diffDays } = require('../utils/subscriptionMath');
const { expireOverdueSubscriptions } = require('./member.service');
const {
  evaluateAndDispatchExpiryAlerts,
  listNotifications,
} = require('./notification.service');

function formatHourLabel(hour24) {
  if (hour24 === 12) return '12 PM';
  if (hour24 > 12) return `${hour24 - 12} PM`;
  return `${hour24} AM`;
}

async function getSummary({ period = 'today', userId = null }) {
  await expireOverdueSubscriptions();

  const { rows: settingsRows } = await query(
    'SELECT expiring_soon_days FROM gym_settings WHERE id = 1'
  );
  const expiringThreshold = Number(settingsRows[0]?.expiring_soon_days || 3);

  await evaluateAndDispatchExpiryAlerts(expiringThreshold);

  const subPeriodWhere = buildManilaPeriodClause('created_at', period);
  const attPeriodWhere = buildManilaPeriodClause('checked_in_at', period);

  const [kpiSubRes, kpiAttRes, peakRes, planDistRes, actionItemsRes] = await Promise.all([
    query(
      `SELECT
         COUNT(*) FILTER (WHERE status_code = 'ACTIVE' AND end_date >= (NOW() AT TIME ZONE 'Asia/Manila')::date)::int AS active_memberships,
         COUNT(*) FILTER (WHERE status_code = 'ACTIVE' AND ${subPeriodWhere})::int AS new_enrollments_in_period,
         COUNT(*) FILTER (WHERE status_code = 'PENDING')::int AS pending_requests,
         COUNT(*) FILTER (
           WHERE status_code = 'ACTIVE'
             AND end_date >= (NOW() AT TIME ZONE 'Asia/Manila')::date
             AND end_date <= (NOW() AT TIME ZONE 'Asia/Manila')::date + ($1::int - 1)
         )::int AS expiring_soon_count,
         COUNT(*) FILTER (WHERE status_code = 'FROZEN')::int AS frozen_count
       FROM member_subscriptions`,
      [expiringThreshold]
    ),
    query(
      `SELECT
         COUNT(*) FILTER (WHERE status_code = 'GRANTED')::int AS total_checkins,
         COUNT(*) FILTER (WHERE status_code = 'GRANTED' AND scan_mode_code = 'MEMBER_SCANNED_GYM')::int AS self_checkins,
         COUNT(*) FILTER (WHERE status_code = 'GRANTED' AND scan_mode_code IN ('STAFF_SCANNED_MEMBER', 'STAFF_MANUAL_LOOKUP'))::int AS staff_checkins,
         COUNT(*) FILTER (WHERE status_code <> 'GRANTED')::int AS denied_attempts
       FROM attendance_logs
       WHERE ${attPeriodWhere}`
    ),
    query(
      `SELECT EXTRACT(HOUR FROM (checked_in_at AT TIME ZONE 'Asia/Manila'))::int AS hour_24,
              COUNT(*)::int AS checkins
       FROM attendance_logs
       WHERE status_code = 'GRANTED' AND ${attPeriodWhere}
       GROUP BY hour_24
       ORDER BY hour_24`
    ),
    query(
      `SELECT p.id, p.name, p.duration_days, p.price,
              COUNT(ms.id) FILTER (
                WHERE ms.status_code = 'ACTIVE'
                  AND ms.end_date >= (NOW() AT TIME ZONE 'Asia/Manila')::date
              )::int AS active_count
       FROM membership_plans p
       LEFT JOIN member_subscriptions ms ON ms.plan_id = p.id
       WHERE p.is_active = TRUE
       GROUP BY p.id, p.name, p.duration_days, p.price
       ORDER BY active_count DESC, p.duration_days ASC`
    ),
    query(
      `SELECT ms.id AS subscription_id, ms.member_id, ms.plan_id,
              ms.plan_name_snapshot, ms.duration_days_snapshot, ms.plan_price_at_purchase,
              ms.status_code, st.description AS status_description,
              ms.start_date, ms.end_date, ms.created_at,
              m.member_code, m.qr_token, m.first_name, m.middle_name, m.last_name, m.phone, m.email,
              (NOW() AT TIME ZONE 'Asia/Manila')::date AS manila_today
       FROM member_subscriptions ms
       JOIN members m ON m.id = ms.member_id
       JOIN membership_statuses st ON st.code = ms.status_code
       WHERE ms.status_code = 'PENDING'
          OR (
            ms.status_code = 'ACTIVE'
            AND ms.end_date >= (NOW() AT TIME ZONE 'Asia/Manila')::date
            AND ms.end_date <= (NOW() AT TIME ZONE 'Asia/Manila')::date + ($1::int - 1)
          )
       ORDER BY
         CASE ms.status_code WHEN 'PENDING' THEN 1 ELSE 2 END,
         ms.end_date ASC NULLS FIRST,
         ms.created_at DESC
       LIMIT 25`,
      [expiringThreshold]
    ),
  ]);

  const kpiSub = kpiSubRes.rows[0] || {};
  const kpiAtt = kpiAttRes.rows[0] || {};

  // Build 6 AM – 10 PM hourly histogram
  const hourMap = new Map();
  for (const r of peakRes.rows) {
    hourMap.set(Number(r.hour_24), Number(r.checkins));
  }
  const peakHours = [];
  for (let h = 6; h <= 22; h++) {
    peakHours.push({
      hour_24: h,
      label: formatHourLabel(h),
      checkins: hourMap.get(h) || 0,
    });
  }

  const totalDistCount = planDistRes.rows.reduce((sum, p) => sum + Number(p.active_count || 0), 0);
  const planDistribution = planDistRes.rows.map((p) => ({
    id: p.id,
    name: p.name,
    duration_days: Number(p.duration_days),
    price: Number(p.price),
    active_count: Number(p.active_count || 0),
    percentage: totalDistCount > 0 ? Math.round((Number(p.active_count || 0) / totalDistCount) * 100) : 0,
  }));

  const actionItems = actionItemsRes.rows.map((r) => {
    const todayIso = toIsoDate(r.manila_today || new Date());
    const endIso = toIsoDate(r.end_date);
    const daysLeft = endIso ? Math.max(0, diffDays(endIso, todayIso) + 1) : 0;
    return {
      subscription_id: r.subscription_id,
      member_id: r.member_id,
      member_code: r.member_code,
      qr_token: r.qr_token,
      full_name: formatFullName(r),
      phone: r.phone,
      email: r.email || '',
      plan_name_snapshot: r.plan_name_snapshot,
      duration_days_snapshot: Number(r.duration_days_snapshot),
      plan_price_at_purchase: Number(r.plan_price_at_purchase),
      status_code: r.status_code,
      status_label: r.status_code === 'PENDING' ? 'Pending Approval' : 'Expiring Soon',
      start_date: toIsoDate(r.start_date),
      end_date: endIso,
      days_remaining: daysLeft,
    };
  });

  const recentNotifs = userId
    ? await listNotifications({ userId, limit: 6 })
    : { notifications: [], unread_count: 0 };

  return {
    period,
    expiring_soon_days: expiringThreshold,
    kpis: {
      active_memberships: Number(kpiSub.active_memberships || 0),
      new_enrollments_in_period: Number(kpiSub.new_enrollments_in_period || 0),
      pending_requests: Number(kpiSub.pending_requests || 0),
      total_checkins: Number(kpiAtt.total_checkins || 0),
      self_checkins: Number(kpiAtt.self_checkins || 0),
      staff_checkins: Number(kpiAtt.staff_checkins || 0),
      denied_attempts: Number(kpiAtt.denied_attempts || 0),
      expiring_soon_count: Number(kpiSub.expiring_soon_count || 0),
      frozen_count: Number(kpiSub.frozen_count || 0),
    },
    peak_hours: peakHours,
    plan_distribution: planDistribution,
    action_items: actionItems,
    recent_notifications: recentNotifs.notifications,
  };
}

module.exports = { getSummary };
