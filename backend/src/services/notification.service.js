const { query } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

async function dispatchOwnerNotification(
  clientOrPool,
  { typeCode, title, message, relatedMemberId = null, actionRoute = '/members' }
) {
  const runner = clientOrPool && typeof clientOrPool.query === 'function' ? clientOrPool : { query };

  // Dispatch to all active Gym Owners and Administrators
  const { rows: recipients } = await runner.query(
    `SELECT id FROM users WHERE role_code IN ('OWNER', 'ADMIN') AND is_active = TRUE`
  );

  for (const r of recipients) {
    await runner.query(
      `INSERT INTO notifications (recipient_user_id, type_code, title, message, related_member_id, action_route)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [r.id, typeCode, title, message, relatedMemberId, actionRoute]
    );
  }
}

async function listNotifications({ userId, typeCode = 'ALL', unreadOnly = false, limit = 30 }) {
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));
  const conditions = ['n.recipient_user_id = $1'];
  const params = [userId];

  if (typeCode && typeCode !== 'ALL') {
    if (typeCode === 'NEW_REGISTRATION_OR_REQUEST') {
      conditions.push(`n.type_code IN ('NEW_REGISTRATION_OR_REQUEST', 'NEW_PLAN_REQUEST')`);
    } else {
      params.push(typeCode);
      conditions.push(`n.type_code = $${params.length}`);
    }
  }

  if (unreadOnly === true || unreadOnly === 'true') {
    conditions.push('n.is_read = FALSE');
  }

  const [rowsRes, unreadRes] = await Promise.all([
    query(
      `SELECT n.id, n.type_code, nt.description AS type_description,
              n.title, n.message, n.related_member_id, n.action_route,
              n.is_read, n.read_at, n.created_at
       FROM notifications n
       JOIN notification_types nt ON nt.code = n.type_code
       WHERE ${conditions.join(' AND ')}
       ORDER BY n.created_at DESC
       LIMIT $${params.length + 1}`,
      [...params, safeLimit]
    ),
    query(
      `SELECT COUNT(*)::int AS unread_count
       FROM notifications
       WHERE recipient_user_id = $1 AND is_read = FALSE`,
      [userId]
    ),
  ]);

  return {
    notifications: rowsRes.rows,
    unread_count: Number(unreadRes.rows[0]?.unread_count || 0),
  };
}

async function markAsRead(notificationId, userId) {
  const { rows } = await query(
    `UPDATE notifications
     SET is_read = TRUE, read_at = COALESCE(read_at, NOW())
     WHERE id = $1 AND recipient_user_id = $2
     RETURNING id, is_read, read_at`,
    [notificationId, userId]
  );
  if (!rows[0]) {
    throw new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
  }
  const { rows: countRows } = await query(
    `SELECT COUNT(*)::int AS unread_count FROM notifications WHERE recipient_user_id = $1 AND is_read = FALSE`,
    [userId]
  );
  return {
    notification: rows[0],
    unread_count: Number(countRows[0]?.unread_count || 0),
  };
}

async function markAllAsRead(userId) {
  await query(
    `UPDATE notifications
     SET is_read = TRUE, read_at = NOW()
     WHERE recipient_user_id = $1 AND is_read = FALSE`,
    [userId]
  );
  return { unread_count: 0 };
}

async function evaluateAndDispatchExpiryAlerts(thresholdDays = 3) {
  const { rows: candidates } = await query(
    `SELECT ms.id, ms.member_id, ms.plan_name_snapshot, ms.end_date,
            m.member_code, m.first_name, m.middle_name, m.last_name
     FROM member_subscriptions ms
     JOIN members m ON m.id = ms.member_id
     WHERE ms.status_code = 'ACTIVE'
       AND ms.end_date >= (NOW() AT TIME ZONE 'Asia/Manila')::date
       AND ms.end_date <= (NOW() AT TIME ZONE 'Asia/Manila')::date + ($1::int - 1)
       AND NOT EXISTS (
         SELECT 1 FROM notifications n
         WHERE n.related_member_id = ms.member_id
           AND n.type_code = 'SUBSCRIPTION_EXPIRY_ALERT'
           AND (n.created_at AT TIME ZONE 'Asia/Manila')::date = (NOW() AT TIME ZONE 'Asia/Manila')::date
       )`,
    [thresholdDays]
  );

  for (const c of candidates) {
    const fullName = [c.first_name, c.middle_name, c.last_name].filter(Boolean).join(' ');
    await dispatchOwnerNotification(null, {
      typeCode: 'SUBSCRIPTION_EXPIRY_ALERT',
      title: 'Membership Expiring Soon',
      message: `${fullName} (${c.member_code})'s ${c.plan_name_snapshot} expires on ${String(c.end_date).slice(0, 10)}.`,
      relatedMemberId: c.member_id,
      actionRoute: '/members',
    });
  }
}

module.exports = {
  dispatchOwnerNotification,
  evaluateAndDispatchExpiryAlerts,
  listNotifications,
  markAsRead,
  markAllAsRead,
};
