const { query, withTransaction } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const {
  formatFullName,
  validateStructuredName,
  normalizePhPhone,
  validateBirthDate,
} = require('../utils/validators');
const { toIsoDate, getSubscriptionDisplayStatus } = require('../utils/subscriptionMath');
const { expireOverdueSubscriptions, shapeSubscriptionRow } = require('./member.service');
const planService = require('./plan.service');
const { dispatchOwnerNotification } = require('./notification.service');

async function getMemberByUserId(clientOrPool, userId, { forUpdate = false } = {}) {
  const runner = clientOrPool && typeof clientOrPool.query === 'function' ? clientOrPool : { query };
  const lockClause = forUpdate ? 'FOR UPDATE OF m' : '';
  const { rows } = await runner.query(
    `SELECT m.*, g.description AS gender_description
     FROM members m
     JOIN genders g ON g.code = m.gender_code
     WHERE m.user_id = $1
     ${lockClause}`,
    [userId]
  );
  if (!rows[0]) {
    throw new AppError('Member profile not found for this account.', 404, 'MEMBER_NOT_FOUND');
  }
  return rows[0];
}

async function getOverview(user) {
  await expireOverdueSubscriptions();

  const memberRow = await getMemberByUserId(null, user.id);

  const [subsRes, plansRes] = await Promise.all([
    query(
      `SELECT ms.*, s.description AS status_description, fr.description AS freeze_reason_description
       FROM member_subscriptions ms
       JOIN membership_statuses s ON s.code = ms.status_code
       LEFT JOIN freeze_reasons fr ON fr.code = ms.freeze_reason_code
       WHERE ms.member_id = $1
       ORDER BY ms.created_at DESC`,
      [memberRow.id]
    ),
    planService.listPlans({ requesterRole: 'MEMBER' }),
  ]);

  const history = subsRes.rows.map(shapeSubscriptionRow);
  const pendingRequest = history.find((s) => s.status_code === 'PENDING') || null;
  const activeOrFrozen =
    history.find((s) => s.status_code === 'ACTIVE') ||
    history.find((s) => s.status_code === 'FROZEN') ||
    history.find((s) => s.status_code !== 'PENDING') ||
    null;

  return {
    member: {
      id: memberRow.id,
      member_code: memberRow.member_code,
      qr_token: memberRow.qr_token,
      first_name: memberRow.first_name,
      middle_name: memberRow.middle_name || '',
      last_name: memberRow.last_name,
      full_name: formatFullName(memberRow),
      email: memberRow.email || user.email,
      phone: memberRow.phone,
      gender_code: memberRow.gender_code,
      gender_description: memberRow.gender_description,
      birth_date: toIsoDate(memberRow.birth_date),
      total_visits: Number(memberRow.total_visits || 0),
    },
    current_subscription: activeOrFrozen,
    pending_request: pendingRequest,
    display_status: activeOrFrozen
      ? activeOrFrozen.display_status
      : pendingRequest
      ? pendingRequest.display_status
      : getSubscriptionDisplayStatus(null),
    active_plans: plansRes.plans,
    subscription_history: history,
  };
}

async function submitPlanRequest(user, { plan_id }) {
  if (!plan_id) {
    throw new AppError('Please select an active membership plan.', 400, 'MISSING_PLAN_ID');
  }

  return withTransaction(async (client) => {
    // Lock member row and existing PENDING rows FOR UPDATE to prevent concurrent duplicate requests
    const member = await getMemberByUserId(client, user.id, { forUpdate: true });

    const { rows: planRows } = await client.query(
      'SELECT id, name, duration_days, price, is_active FROM membership_plans WHERE id = $1',
      [plan_id]
    );
    if (!planRows[0] || !planRows[0].is_active) {
      throw new AppError('Please select an active membership plan.', 400, 'INVALID_PLAN');
    }
    const plan = planRows[0];

    await client.query(
      `SELECT id FROM member_subscriptions
       WHERE member_id = $1 AND status_code = 'PENDING'
       FOR UPDATE`,
      [member.id]
    );

    // Replace any previous unapproved PENDING request cleanly
    await client.query(
      `DELETE FROM member_subscriptions
       WHERE member_id = $1 AND status_code = 'PENDING'`,
      [member.id]
    );

    const { rows: inserted } = await client.query(
      `INSERT INTO member_subscriptions (
        member_id, plan_id, plan_name_snapshot, duration_days_snapshot,
        plan_price_at_purchase, status_code
      )
      VALUES ($1, $2, $3, $4, $5, 'PENDING')
      RETURNING *`,
      [member.id, plan.id, plan.name, plan.duration_days, plan.price]
    );

    const requestSub = shapeSubscriptionRow(inserted[0]);
    const fullName = formatFullName(member);

    await dispatchOwnerNotification(client, {
      typeCode: 'NEW_PLAN_REQUEST',
      title: 'New Membership Plan Request',
      message: `${fullName} (${member.member_code}) requested '${plan.name}' (₱${Number(plan.price).toFixed(2)}).`,
      relatedMemberId: member.id,
      actionRoute: '/members',
    });

    return { request: requestSub };
  });
}

async function cancelPendingRequest(user, subscriptionId) {
  return withTransaction(async (client) => {
    const member = await getMemberByUserId(client, user.id);

    const { rows: subRows } = await client.query(
      `SELECT id, status_code FROM member_subscriptions
       WHERE id = $1 AND member_id = $2
       FOR UPDATE`,
      [subscriptionId, member.id]
    );
    if (!subRows[0]) {
      throw new AppError('Plan request not found.', 404, 'REQUEST_NOT_FOUND');
    }
    if (subRows[0].status_code !== 'PENDING') {
      throw new AppError('Only Pending Approval requests can be cancelled.', 400, 'INVALID_STATUS');
    }

    await client.query('DELETE FROM member_subscriptions WHERE id = $1', [subscriptionId]);
    return { cancelled_id: subscriptionId };
  });
}

async function updateOwnProfile(user, payload) {
  const { first_name, middle_name, last_name } = validateStructuredName(payload);
  const phone = normalizePhPhone(payload.phone);
  const genderCode = (payload.gender_code || '').trim().toUpperCase();
  const birthDate = validateBirthDate(payload.birth_date);

  const { rows: genderRows } = await query('SELECT code FROM genders WHERE code = $1', [genderCode]);
  if (!genderRows[0]) {
    throw new AppError('Please select a gender option.', 400, 'INVALID_GENDER');
  }

  return withTransaction(async (client) => {
    const member = await getMemberByUserId(client, user.id);

    const { rows: dupPhone } = await client.query(
      'SELECT id FROM members WHERE phone = $1 AND id <> $2',
      [phone, member.id]
    );
    if (dupPhone[0]) {
      throw new AppError('A member with this phone number is already registered.', 409, 'DUPLICATE_PHONE');
    }

    await client.query(
      `UPDATE users
       SET first_name = $1, middle_name = $2, last_name = $3, updated_at = NOW()
       WHERE id = $4`,
      [first_name, middle_name, last_name, user.id]
    );

    const { rows: updatedRows } = await client.query(
      `UPDATE members
       SET first_name = $1, middle_name = $2, last_name = $3, phone = $4,
           gender_code = $5, birth_date = $6, updated_at = NOW()
       WHERE id = $7
       RETURNING id, member_code, first_name, middle_name, last_name, email, phone, gender_code, birth_date`,
      [first_name, middle_name, last_name, phone, genderCode, birthDate, member.id]
    );

    return {
      member: {
        ...updatedRows[0],
        full_name: formatFullName(updatedRows[0]),
        birth_date: toIsoDate(updatedRows[0].birth_date),
      },
    };
  });
}

module.exports = {
  getOverview,
  submitPlanRequest,
  cancelPendingRequest,
  updateOwnProfile,
};
