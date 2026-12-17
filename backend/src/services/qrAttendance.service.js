const crypto = require('crypto');
const { query, withTransaction } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const {
  formatFullName,
  formatPHP,
  parsePagination,
  buildPaginationMeta,
  buildManilaPeriodClause,
} = require('../utils/validators');
const { toIsoDate, diffDays } = require('../utils/subscriptionMath');
const { recordAuditLog } = require('./audit.service');
const { dispatchOwnerNotification } = require('./notification.service');

const VALID_STAFF_SCAN_MODES = ['STAFF_SCANNED_MEMBER', 'STAFF_MANUAL_LOOKUP'];

function formatManilaTime(ts) {
  return new Date(ts).toLocaleTimeString('en-PH', {
    timeZone: 'Asia/Manila',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

async function processQrAttendanceCheckIn(client, { memberRow, scanModeCode, scannedByUser = null }) {
  // 1. Lock member row FOR UPDATE to serialize concurrent scans
  const { rows: lockedMemRows } = await client.query(
    `SELECT id, member_code, qr_token, first_name, middle_name, last_name, phone, email, total_visits
     FROM members
     WHERE id = $1
     FOR UPDATE`,
    [memberRow.id]
  );
  const member = lockedMemRows[0];
  const fullName = formatFullName(member);

  // 2. Enforce 5-minute duplicate scan cooldown on GRANTED check-ins
  const { rows: recentRows } = await client.query(
    `SELECT id, checked_in_at, plan_name_snapshot, days_remaining_snapshot
     FROM attendance_logs
     WHERE member_id = $1
       AND status_code = 'GRANTED'
       AND checked_in_at >= NOW() - INTERVAL '5 minutes'
     ORDER BY checked_in_at DESC
     LIMIT 1`,
    [member.id]
  );

  if (recentRows[0]) {
    const timeStr = formatManilaTime(recentRows[0].checked_in_at);
    return {
      cooldown_active: true,
      status_code: 'GRANTED',
      status_description: 'Already Checked In (Cooldown)',
      checked_in_at: recentRows[0].checked_in_at,
      message: `Already checked in at ${timeStr} today! Enjoy your workout, ${member.first_name}.`,
      member: {
        id: member.id,
        member_code: member.member_code,
        full_name: fullName,
        first_name: member.first_name,
        total_visits: Number(member.total_visits || 0),
      },
      plan_name_snapshot: recentRows[0].plan_name_snapshot,
      days_remaining_snapshot: recentRows[0].days_remaining_snapshot,
    };
  }

  // 3. Lock member's subscriptions FOR UPDATE & evaluate status
  const { rows: subRows } = await client.query(
    `SELECT ms.*, fr.description AS freeze_reason_description,
            (NOW() AT TIME ZONE 'Asia/Manila')::date AS manila_today
     FROM member_subscriptions ms
     LEFT JOIN freeze_reasons fr ON fr.code = ms.freeze_reason_code
     WHERE ms.member_id = $1
     ORDER BY
       CASE ms.status_code
         WHEN 'ACTIVE' THEN 1
         WHEN 'FROZEN' THEN 2
         WHEN 'PENDING' THEN 3
         WHEN 'EXPIRED' THEN 4
         ELSE 5
       END,
       ms.end_date DESC NULLS LAST,
       ms.created_at DESC
     LIMIT 1
     FOR UPDATE OF ms`,
    [member.id]
  );

  const sub = subRows[0] || null;
  let statusCode = 'DENIED_NO_PLAN';
  let denialReason = `${fullName} does not have an active membership plan.`;
  let planNameSnapshot = null;
  let daysRemainingSnapshot = null;
  let subscriptionId = sub ? sub.id : null;

  if (sub) {
    planNameSnapshot = sub.plan_name_snapshot;
    const todayIso = toIsoDate(sub.manila_today || new Date());
    const endIso = toIsoDate(sub.end_date);

    if (sub.status_code === 'ACTIVE' && endIso && endIso >= todayIso) {
      statusCode = 'GRANTED';
      denialReason = null;
      daysRemainingSnapshot = Math.max(1, diffDays(endIso, todayIso) + 1);
    } else if (sub.status_code === 'ACTIVE' && endIso && endIso < todayIso) {
      // Auto-transition overdue active subscription to EXPIRED
      await client.query(
        `UPDATE member_subscriptions SET status_code = 'EXPIRED', updated_at = NOW() WHERE id = $1`,
        [sub.id]
      );
      statusCode = 'DENIED_EXPIRED';
      daysRemainingSnapshot = 0;
      denialReason = `${fullName}'s ${sub.plan_name_snapshot} expired on ${endIso}.`;
    } else if (sub.status_code === 'FROZEN') {
      statusCode = 'DENIED_FROZEN';
      denialReason = `${fullName}'s membership is currently Frozen (${sub.freeze_reason_description || 'Approved Hold'}).`;
    } else if (sub.status_code === 'PENDING') {
      statusCode = 'DENIED_PENDING';
      denialReason = `${fullName} requested '${sub.plan_name_snapshot}' (${formatPHP(sub.plan_price_at_purchase)}) and is awaiting front-desk approval.`;
    } else if (sub.status_code === 'EXPIRED') {
      statusCode = 'DENIED_EXPIRED';
      daysRemainingSnapshot = 0;
      denialReason = `${fullName}'s ${sub.plan_name_snapshot} expired on ${endIso || 'a previous date'}.`;
    } else {
      statusCode = 'DENIED_NO_PLAN';
      denialReason = `${fullName} does not have an active membership plan.`;
    }
  }

  // 4. Insert attendance log
  const { rows: logRows } = await client.query(
    `INSERT INTO attendance_logs (
      member_id, subscription_id, scan_mode_code, status_code,
      plan_name_snapshot, days_remaining_snapshot, denial_reason, scanned_by_user_id
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING id, checked_in_at`,
    [
      member.id,
      subscriptionId,
      scanModeCode,
      statusCode,
      planNameSnapshot,
      daysRemainingSnapshot,
      denialReason,
      scannedByUser ? scannedByUser.id : null,
    ]
  );

  const log = logRows[0];
  let totalVisits = Number(member.total_visits || 0);

  if (statusCode === 'GRANTED') {
    totalVisits += 1;
    await client.query(
      `UPDATE members
       SET total_visits = total_visits + 1, last_check_in_at = NOW(), updated_at = NOW()
       WHERE id = $1`,
      [member.id]
    );
  }

  // Fetch user-friendly descriptions
  const { rows: refRows } = await client.query(
    `SELECT
       (SELECT description FROM attendance_statuses WHERE code = $1) AS status_description,
       (SELECT description FROM attendance_scan_modes WHERE code = $2) AS scan_mode_description`,
    [statusCode, scanModeCode]
  );

  const statusDescription = refRows[0]?.status_description || statusCode;
  const scanModeDescription = refRows[0]?.scan_mode_description || scanModeCode;

  // 5. Dispatch Owner In-App Notification on denied attempts or member self check-in
  if (statusCode !== 'GRANTED') {
    await dispatchOwnerNotification(client, {
      typeCode: 'ATTENDANCE_ALERT',
      title: `Entry Denied — ${statusDescription}`,
      message: `${fullName} (${member.member_code}) was denied entry via ${scanModeDescription}: ${denialReason}`,
      relatedMemberId: member.id,
      actionRoute: '/attendance',
    });
  } else if (scanModeCode === 'MEMBER_SCANNED_GYM') {
    await dispatchOwnerNotification(client, {
      typeCode: 'ATTENDANCE_ALERT',
      title: 'Member Self Check-In',
      message: `${fullName} (${member.member_code}) checked in via Static Gym Venue QR (${planNameSnapshot} • ${daysRemainingSnapshot} days left).`,
      relatedMemberId: member.id,
      actionRoute: '/attendance',
    });
  }

  const timeStr = formatManilaTime(log.checked_in_at);
  const message =
    statusCode === 'GRANTED'
      ? scanModeCode === 'MEMBER_SCANNED_GYM'
        ? `Check-In Confirmed at ${timeStr}! You have ${daysRemainingSnapshot} ${daysRemainingSnapshot === 1 ? 'day' : 'days'} remaining on your ${planNameSnapshot}.`
        : `Access Granted — Welcome back to Mad Max Gym, ${fullName}! (${planNameSnapshot} • ${daysRemainingSnapshot} Days Left)`
      : denialReason;

  return {
    id: log.id,
    cooldown_active: false,
    status_code: statusCode,
    status_description: statusDescription,
    scan_mode_code: scanModeCode,
    scan_mode_description: scanModeDescription,
    checked_in_at: log.checked_in_at,
    message,
    denial_reason: denialReason,
    plan_name_snapshot: planNameSnapshot,
    days_remaining_snapshot: daysRemainingSnapshot,
    subscription_id: subscriptionId,
    member: {
      id: member.id,
      member_code: member.member_code,
      full_name: fullName,
      first_name: member.first_name,
      total_visits: totalVisits,
    },
  };
}

async function scanMember({ qr_or_code, scan_mode_code = 'STAFF_SCANNED_MEMBER' }, actor) {
  const input = typeof qr_or_code === 'string' ? qr_or_code.trim() : '';
  if (!input) {
    throw new AppError(
      'Please scan a valid Member QR code or enter a Member ID / phone number.',
      400,
      'MISSING_QR_OR_CODE'
    );
  }

  const mode = VALID_STAFF_SCAN_MODES.includes(scan_mode_code)
    ? scan_mode_code
    : 'STAFF_SCANNED_MEMBER';

  const normalizedPhone = input.replace(/[\s\-()]/g, '');
  const upperInput = input.toUpperCase();
  const isFourDigitSuffix = /^\d{4}$/.test(input);

  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT id FROM members
       WHERE UPPER(member_code) = $1
          OR qr_token = $2
          OR phone = $3
          OR ($4::boolean AND RIGHT(member_code, 4) = $5)
       LIMIT 1`,
      [upperInput, input, normalizedPhone, isFourDigitSuffix, input]
    );

    if (!rows[0]) {
      throw new AppError(
        `No member found matching '${input}'. Please check the code or search by name.`,
        404,
        'MEMBER_NOT_FOUND'
      );
    }

    return processQrAttendanceCheckIn(client, {
      memberRow: rows[0],
      scanModeCode: mode,
      scannedByUser: actor,
    });
  });
}

async function scanVenue({ venue_qr_token }, memberUser) {
  const token = typeof venue_qr_token === 'string' ? venue_qr_token.trim() : '';
  if (!token) {
    throw new AppError(
      'Invalid or outdated Gym Venue QR code. Please scan the official QR poster at the front desk.',
      400,
      'INVALID_VENUE_QR'
    );
  }

  return withTransaction(async (client) => {
    const { rows: settingsRows } = await client.query(
      'SELECT venue_qr_token FROM gym_settings WHERE id = 1'
    );
    const activeToken = settingsRows[0]?.venue_qr_token;
    if (!activeToken || token !== activeToken) {
      throw new AppError(
        'Invalid or outdated Gym Venue QR code. Please scan the official QR poster at the front desk.',
        400,
        'OUTDATED_VENUE_QR'
      );
    }

    const { rows: memRows } = await client.query(
      'SELECT id FROM members WHERE user_id = $1',
      [memberUser.id]
    );
    if (!memRows[0]) {
      throw new AppError('Member profile not found for this account.', 404, 'MEMBER_NOT_FOUND');
    }

    return processQrAttendanceCheckIn(client, {
      memberRow: memRows[0],
      scanModeCode: 'MEMBER_SCANNED_GYM',
      scannedByUser: null,
    });
  });
}

async function listAttendanceLogs({ period = 'today', scan_mode = 'ALL', status = 'ALL', search, page, limit }) {
  const pagination = parsePagination({ page, limit });
  const conditions = [];
  const params = [];

  if (period && period !== 'all') {
    conditions.push(buildManilaPeriodClause('al.checked_in_at', period));
  }

  if (scan_mode && scan_mode !== 'ALL') {
    params.push(scan_mode);
    conditions.push(`al.scan_mode_code = $${params.length}`);
  }

  if (status === 'GRANTED') {
    conditions.push(`al.status_code = 'GRANTED'`);
  } else if (status === 'DENIED') {
    conditions.push(`al.status_code <> 'GRANTED'`);
  }

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    const idx = params.length;
    conditions.push(
      `(LOWER(m.first_name || ' ' || COALESCE(m.middle_name || ' ', '') || m.last_name) LIKE $${idx}
        OR LOWER(COALESCE(m.member_code, '')) LIKE $${idx}
        OR LOWER(COALESCE(m.phone, '')) LIKE $${idx})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRes, rowsRes, kpiRes] = await Promise.all([
    query(
      `SELECT COUNT(*)::int AS total
       FROM attendance_logs al
       JOIN members m ON m.id = al.member_id
       ${whereClause}`,
      params
    ),
    query(
      `SELECT al.id, al.member_id, al.subscription_id, al.scan_mode_code,
              sm.description AS scan_mode_description,
              al.status_code, st.description AS status_description,
              al.plan_name_snapshot, al.days_remaining_snapshot, al.denial_reason,
              al.checked_in_at,
              m.member_code, m.qr_token, m.first_name, m.middle_name, m.last_name, m.phone
       FROM attendance_logs al
       JOIN members m ON m.id = al.member_id
       JOIN attendance_scan_modes sm ON sm.code = al.scan_mode_code
       JOIN attendance_statuses st ON st.code = al.status_code
       ${whereClause}
       ORDER BY al.checked_in_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pagination.limit, pagination.offset]
    ),
    query(
      `SELECT
         COUNT(*) FILTER (WHERE status_code = 'GRANTED')::int AS granted_today,
         COUNT(*) FILTER (WHERE status_code = 'GRANTED' AND scan_mode_code = 'MEMBER_SCANNED_GYM')::int AS self_checkins_today,
         COUNT(*) FILTER (WHERE status_code = 'GRANTED' AND scan_mode_code IN ('STAFF_SCANNED_MEMBER', 'STAFF_MANUAL_LOOKUP'))::int AS staff_scans_today,
         COUNT(*) FILTER (WHERE status_code <> 'GRANTED')::int AS denied_today
       FROM attendance_logs
       WHERE (checked_in_at AT TIME ZONE 'Asia/Manila')::date = (NOW() AT TIME ZONE 'Asia/Manila')::date`
    ),
  ]);

  const total = Number(countRes.rows[0]?.total || 0);

  const logs = rowsRes.rows.map((r) => ({
    id: r.id,
    member_id: r.member_id,
    member_code: r.member_code,
    qr_token: r.qr_token,
    member_full_name: formatFullName(r),
    member_phone: r.phone,
    subscription_id: r.subscription_id,
    scan_mode_code: r.scan_mode_code,
    scan_mode_description: r.scan_mode_description,
    status_code: r.status_code,
    status_description: r.status_description,
    plan_name_snapshot: r.plan_name_snapshot,
    days_remaining_snapshot: r.days_remaining_snapshot,
    denial_reason: r.denial_reason,
    checked_in_at: r.checked_in_at,
  }));

  const kpis = kpiRes.rows[0] || {};

  return {
    logs,
    summary: {
      granted_today: Number(kpis.granted_today || 0),
      self_checkins_today: Number(kpis.self_checkins_today || 0),
      staff_scans_today: Number(kpis.staff_scans_today || 0),
      denied_today: Number(kpis.denied_today || 0),
    },
    pagination: buildPaginationMeta({ page: pagination.page, limit: pagination.limit, total }),
  };
}

async function getMyHistory(memberUser, { page, limit }) {
  const pagination = parsePagination({ page, limit });
  const { rows: memRows } = await query(
    'SELECT id, member_code, qr_token, first_name, middle_name, last_name, total_visits FROM members WHERE user_id = $1',
    [memberUser.id]
  );
  if (!memRows[0]) {
    throw new AppError('Member profile not found for this account.', 404, 'MEMBER_NOT_FOUND');
  }
  const member = memRows[0];

  const [countRes, logsRes] = await Promise.all([
    query('SELECT COUNT(*)::int AS total FROM attendance_logs WHERE member_id = $1', [member.id]),
    query(
      `SELECT al.id, al.scan_mode_code, sm.description AS scan_mode_description,
              al.status_code, st.description AS status_description,
              al.plan_name_snapshot, al.days_remaining_snapshot, al.denial_reason, al.checked_in_at
       FROM attendance_logs al
       JOIN attendance_scan_modes sm ON sm.code = al.scan_mode_code
       JOIN attendance_statuses st ON st.code = al.status_code
       WHERE al.member_id = $1
       ORDER BY al.checked_in_at DESC
       LIMIT $2 OFFSET $3`,
      [member.id, pagination.limit, pagination.offset]
    ),
  ]);

  const total = Number(countRes.rows[0]?.total || 0);

  return {
    pass: {
      member_id: member.id,
      member_code: member.member_code,
      qr_token: member.qr_token,
      full_name: formatFullName(member),
      total_visits: Number(member.total_visits || 0),
    },
    logs: logsRes.rows,
    pagination: buildPaginationMeta({ page: pagination.page, limit: pagination.limit, total }),
  };
}

async function getVenueQr() {
  const { rows } = await query(
    `SELECT gym_name, branch_address AS address, branch_address, contact_phone, operating_hours,
            venue_qr_token, venue_qr_updated_at
     FROM gym_settings
     WHERE id = 1`
  );
  return rows[0];
}

async function regenerateVenueQr(actor) {
  const year = new Date().getFullYear();
  const nextToken = `GYM-VENUE-MM-${year}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE gym_settings
       SET venue_qr_token = $1,
           venue_qr_updated_at = NOW(),
           venue_qr_updated_by = $2,
           updated_at = NOW()
       WHERE id = 1
       RETURNING gym_name, branch_address AS address, branch_address, contact_phone, operating_hours, venue_qr_token, venue_qr_updated_at`,
      [nextToken, actor.id]
    );

    await recordAuditLog(client, {
      actor,
      actionSummary: 'Regenerated Static Gym Venue QR token',
      targetEntity: 'gym_settings',
      metadata: { venue_qr_token: nextToken },
    });

    return rows[0];
  });
}

module.exports = {
  scanMember,
  scanVenue,
  listAttendanceLogs,
  getMyHistory,
  getVenueQr,
  regenerateVenueQr,
};
