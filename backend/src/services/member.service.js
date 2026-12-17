const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { query, withTransaction } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const {
  formatFullName,
  validateStructuredName,
  validateEmail,
  normalizePhPhone,
  validatePasswordPolicy,
  validateBirthDate,
  parsePagination,
} = require('../utils/validators');
const {
  toIsoDate,
  calculateStackedValidity,
  getSubscriptionDisplayStatus,
} = require('../utils/subscriptionMath');
const { recordAuditLog } = require('./audit.service');
const { dispatchOwnerNotification } = require('./notification.service');

async function generateMemberCodeAndQr(client) {
  const { rows } = await client.query(`SELECT nextval('member_code_seq') AS seq`);
  const year = new Date().getFullYear();
  const seq = String(rows[0].seq).padStart(4, '0');
  const memberCode = `MEM-${year}-${seq}`;
  const qrToken = `MMG-MEM-${memberCode}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  return { memberCode, qrToken };
}

function shapeSubscriptionRow(row) {
  if (!row || !row.id) return null;
  const display = getSubscriptionDisplayStatus(row);
  return {
    id: row.id,
    member_id: row.member_id,
    plan_id: row.plan_id,
    plan_name_snapshot: row.plan_name_snapshot,
    duration_days_snapshot: Number(row.duration_days_snapshot),
    plan_price_at_purchase: Number(row.plan_price_at_purchase),
    status_code: row.status_code,
    status_description: row.status_description || display.label,
    display_status: display,
    start_date: toIsoDate(row.start_date),
    end_date: toIsoDate(row.end_date),
    frozen_at: row.frozen_at,
    frozen_days: Number(row.frozen_days || 0),
    freeze_reason_code: row.freeze_reason_code || null,
    freeze_reason_description: row.freeze_reason_description || null,
    freeze_notes: row.freeze_notes || '',
    cancel_reason: row.cancel_reason || '',
    notes: row.notes || '',
    created_at: row.created_at,
  };
}

async function expireOverdueSubscriptions() {
  await query(
    `UPDATE member_subscriptions
     SET status_code = 'EXPIRED', updated_at = NOW()
     WHERE status_code = 'ACTIVE' AND end_date < (NOW() AT TIME ZONE 'Asia/Manila')::date`
  );
}

async function listMembers({ search, status = 'ALL', page, limit }) {
  const pagination = parsePagination({ page, limit });

  await expireOverdueSubscriptions();

  const { rows } = await query(
    `SELECT m.id, m.user_id, m.member_code, m.qr_token,
            m.first_name, m.middle_name, m.last_name,
            m.email, m.phone, m.gender_code, g.description AS gender_description,
            m.birth_date, m.total_visits, m.last_check_in_at, m.is_active, m.created_at,
            -- Priority: latest PENDING request, else latest ACTIVE/FROZEN, else most recent historical
            pending_sub.id AS pending_id,
            pending_sub.plan_id AS pending_plan_id,
            pending_sub.plan_name_snapshot AS pending_plan_name,
            pending_sub.duration_days_snapshot AS pending_duration_days,
            pending_sub.plan_price_at_purchase AS pending_price,
            pending_sub.status_code AS pending_status_code,
            pending_sub.created_at AS pending_created_at,
            cur_sub.id AS sub_id,
            cur_sub.plan_id AS sub_plan_id,
            cur_sub.plan_name_snapshot AS sub_plan_name,
            cur_sub.duration_days_snapshot AS sub_duration_days,
            cur_sub.plan_price_at_purchase AS sub_price,
            cur_sub.status_code AS sub_status_code,
            ms_ref.description AS sub_status_description,
            cur_sub.start_date AS sub_start_date,
            cur_sub.end_date AS sub_end_date,
            cur_sub.frozen_at AS sub_frozen_at,
            cur_sub.frozen_days AS sub_frozen_days,
            cur_sub.freeze_reason_code AS sub_freeze_reason_code,
            fr_ref.description AS sub_freeze_reason_description,
            cur_sub.freeze_notes AS sub_freeze_notes,
            cur_sub.cancel_reason AS sub_cancel_reason,
            cur_sub.notes AS sub_notes,
            cur_sub.created_at AS sub_created_at
     FROM members m
     JOIN genders g ON g.code = m.gender_code
     LEFT JOIN LATERAL (
       SELECT * FROM member_subscriptions ms
       WHERE ms.member_id = m.id AND ms.status_code = 'PENDING'
       ORDER BY ms.created_at DESC LIMIT 1
     ) pending_sub ON TRUE
     LEFT JOIN LATERAL (
       SELECT * FROM member_subscriptions ms
       WHERE ms.member_id = m.id AND ms.status_code <> 'PENDING'
       ORDER BY
         CASE ms.status_code
           WHEN 'ACTIVE' THEN 1
           WHEN 'FROZEN' THEN 2
           WHEN 'EXPIRED' THEN 3
           ELSE 4
         END,
         ms.end_date DESC NULLS LAST,
         ms.created_at DESC
       LIMIT 1
     ) cur_sub ON TRUE
     LEFT JOIN membership_statuses ms_ref ON ms_ref.code = cur_sub.status_code
     LEFT JOIN freeze_reasons fr_ref ON fr_ref.code = cur_sub.freeze_reason_code
     ORDER BY m.created_at DESC`
  );

  const allShaped = rows.map((row) => {
    const activeOrLatestSub = row.sub_id
      ? shapeSubscriptionRow({
          id: row.sub_id,
          member_id: row.id,
          plan_id: row.sub_plan_id,
          plan_name_snapshot: row.sub_plan_name,
          duration_days_snapshot: row.sub_duration_days,
          plan_price_at_purchase: row.sub_price,
          status_code: row.sub_status_code,
          status_description: row.sub_status_description,
          start_date: row.sub_start_date,
          end_date: row.sub_end_date,
          frozen_at: row.sub_frozen_at,
          frozen_days: row.sub_frozen_days,
          freeze_reason_code: row.sub_freeze_reason_code,
          freeze_reason_description: row.sub_freeze_reason_description,
          freeze_notes: row.sub_freeze_notes,
          cancel_reason: row.sub_cancel_reason,
          notes: row.sub_notes,
          created_at: row.sub_created_at,
        })
      : null;

    const pendingRequest = row.pending_id
      ? shapeSubscriptionRow({
          id: row.pending_id,
          member_id: row.id,
          plan_id: row.pending_plan_id,
          plan_name_snapshot: row.pending_plan_name,
          duration_days_snapshot: row.pending_duration_days,
          plan_price_at_purchase: row.pending_price,
          status_code: 'PENDING',
          status_description: 'Pending Approval',
          created_at: row.pending_created_at,
        })
      : null;

    const primaryDisplay = pendingRequest
      ? pendingRequest.display_status
      : activeOrLatestSub
      ? activeOrLatestSub.display_status
      : getSubscriptionDisplayStatus(null);

    return {
      id: row.id,
      user_id: row.user_id,
      has_portal_login: Boolean(row.user_id),
      member_code: row.member_code,
      qr_token: row.qr_token,
      first_name: row.first_name,
      middle_name: row.middle_name || '',
      last_name: row.last_name,
      full_name: formatFullName(row),
      email: row.email || '',
      phone: row.phone,
      gender_code: row.gender_code,
      gender_description: row.gender_description,
      birth_date: toIsoDate(row.birth_date),
      total_visits: Number(row.total_visits || 0),
      last_check_in_at: row.last_check_in_at,
      is_active: Boolean(row.is_active),
      created_at: row.created_at,
      current_subscription: activeOrLatestSub,
      pending_request: pendingRequest,
      display_status: primaryDisplay,
    };
  });

  // Unfiltered KPI Summary Strip (US-MEM-01)
  const summary = {
    total_members: allShaped.length,
    active_memberships: allShaped.filter(
      (m) =>
        m.current_subscription &&
        ['ACTIVE', 'EXPIRING_SOON'].includes(m.current_subscription.display_status.code)
    ).length,
    pending_requests: allShaped.filter((m) => Boolean(m.pending_request)).length,
    expiring_soon: allShaped.filter(
      (m) =>
        m.current_subscription &&
        m.current_subscription.display_status.code === 'EXPIRING_SOON'
    ).length,
  };

  let filtered = allShaped;

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(
      (m) =>
        m.full_name.toLowerCase().includes(q) ||
        (m.member_code && m.member_code.toLowerCase().includes(q)) ||
        (m.phone && m.phone.toLowerCase().includes(q)) ||
        (m.email && m.email.toLowerCase().includes(q))
    );
  }

  if (status && status !== 'ALL') {
    filtered = filtered.filter((m) => {
      if (status === 'PENDING') return Boolean(m.pending_request);
      if (status === 'ACTIVE') {
        return (
          m.current_subscription &&
          ['ACTIVE', 'EXPIRING_SOON'].includes(m.current_subscription.display_status.code)
        );
      }
      if (status === 'EXPIRING_SOON') {
        return (
          m.current_subscription &&
          m.current_subscription.display_status.code === 'EXPIRING_SOON'
        );
      }
      if (status === 'FROZEN') {
        return m.current_subscription?.display_status.code === 'FROZEN';
      }
      if (status === 'EXPIRED') {
        return m.current_subscription?.display_status.code === 'EXPIRED';
      }
      if (status === 'NO_PLAN') {
        return !m.current_subscription && !m.pending_request;
      }
      return true;
    });
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pagination.limit));
  const paged = filtered.slice(pagination.offset, pagination.offset + pagination.limit);

  return {
    members: paged,
    summary,
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages,
      hasMore: pagination.page < totalPages,
    },
  };
}

async function createWalkInMember(payload, actor) {
  const { first_name, middle_name, last_name } = validateStructuredName(payload);
  const phone = normalizePhPhone(payload.phone);
  const genderCode = (payload.gender_code || '').trim().toUpperCase();
  const birthDate = validateBirthDate(payload.birth_date);
  const createPortalLogin = Boolean(payload.create_portal_login);
  const email = validateEmail(payload.email, createPortalLogin);
  const password = createPortalLogin ? validatePasswordPolicy(payload.password) : null;
  const planId = payload.plan_id || null;

  const { rows: genderRows } = await query('SELECT code FROM genders WHERE code = $1', [genderCode]);
  if (!genderRows[0]) {
    throw new AppError('Please select a gender option.', 400, 'INVALID_GENDER');
  }

  return withTransaction(async (client) => {
    const { rows: dupPhone } = await client.query('SELECT id FROM members WHERE phone = $1', [phone]);
    if (dupPhone[0]) {
      throw new AppError('A member with this phone number is already registered.', 409, 'DUPLICATE_PHONE');
    }

    let userId = null;
    if (createPortalLogin) {
      const { rows: dupEmail } = await client.query(
        'SELECT id FROM users WHERE LOWER(email) = LOWER($1)',
        [email]
      );
      if (dupEmail[0]) {
        throw new AppError('An account with this email address is already registered.', 409, 'DUPLICATE_EMAIL');
      }
      const passwordHash = await bcrypt.hash(password, 10);
      const { rows: userRows } = await client.query(
        `INSERT INTO users (first_name, middle_name, last_name, email, password_hash, role_code, is_email_verified, is_active)
         VALUES ($1, $2, $3, $4, $5, 'MEMBER', TRUE, TRUE)
         RETURNING id`,
        [first_name, middle_name, last_name, email, passwordHash]
      );
      userId = userRows[0].id;
    }

    const { memberCode, qrToken } = await generateMemberCodeAndQr(client);

    const { rows: memberRows } = await client.query(
      `INSERT INTO members (user_id, member_code, qr_token, first_name, middle_name, last_name, email, phone, gender_code, birth_date, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, TRUE)
       RETURNING id, member_code, qr_token, first_name, middle_name, last_name, email, phone, gender_code, birth_date`,
      [userId, memberCode, qrToken, first_name, middle_name, last_name, email, phone, genderCode, birthDate]
    );

    const member = memberRows[0];
    let createdSubscription = null;

    if (planId) {
      const { rows: planRows } = await client.query(
        'SELECT id, name, duration_days, price, is_active FROM membership_plans WHERE id = $1',
        [planId]
      );
      if (!planRows[0] || !planRows[0].is_active) {
        throw new AppError('Please select an active membership plan.', 400, 'INVALID_PLAN');
      }
      const plan = planRows[0];
      const validity = calculateStackedValidity({
        currentActiveSubscription: null,
        durationDays: plan.duration_days,
      });

      const { rows: subRows } = await client.query(
        `INSERT INTO member_subscriptions (
          member_id, plan_id, plan_name_snapshot, duration_days_snapshot,
          plan_price_at_purchase, status_code, start_date, end_date, approved_by_user_id
        )
        VALUES ($1, $2, $3, $4, $5, 'ACTIVE', $6, $7, $8)
        RETURNING *`,
        [
          member.id,
          plan.id,
          plan.name,
          plan.duration_days,
          plan.price,
          validity.startDate,
          validity.endDate,
          actor.id,
        ]
      );
      createdSubscription = shapeSubscriptionRow(subRows[0]);
    }

    const fullName = formatFullName(member);

    await recordAuditLog(client, {
      actor,
      actionSummary: `Registered walk-in member ${fullName} (${memberCode})${createdSubscription ? ` with ${createdSubscription.plan_name_snapshot}` : ''}`,
      targetEntity: 'member',
      metadata: {
        member_id: member.id,
        member_code: memberCode,
        create_portal_login: createPortalLogin,
        plan_id: planId,
      },
    });

    if (actor.role_code === 'STAFF') {
      await dispatchOwnerNotification(client, {
        typeCode: 'STAFF_ACTION_AUDIT',
        title: 'Walk-In Member Registered by Staff',
        message: `${formatFullName(actor)} registered ${fullName} (${memberCode})${
          createdSubscription ? ` and activated ${createdSubscription.plan_name_snapshot}.` : '.'
        }`,
        relatedMemberId: member.id,
        actionRoute: '/members',
      });
    }

    return {
      member: {
        ...member,
        full_name: fullName,
        has_portal_login: Boolean(userId),
      },
      subscription: createdSubscription,
    };
  });
}

async function updateMember(memberId, payload, actor) {
  const { first_name, middle_name, last_name } = validateStructuredName(payload);
  const phone = normalizePhPhone(payload.phone);
  const email = validateEmail(payload.email, false);
  const genderCode = (payload.gender_code || '').trim().toUpperCase();
  const birthDate = validateBirthDate(payload.birth_date);

  const { rows: genderRows } = await query('SELECT code FROM genders WHERE code = $1', [genderCode]);
  if (!genderRows[0]) {
    throw new AppError('Please select a gender option.', 400, 'INVALID_GENDER');
  }

  return withTransaction(async (client) => {
    const { rows: existingRows } = await client.query(
      'SELECT id, user_id, member_code FROM members WHERE id = $1 FOR UPDATE',
      [memberId]
    );
    if (!existingRows[0]) {
      throw new AppError('Member record not found.', 404, 'MEMBER_NOT_FOUND');
    }

    const { rows: dupPhone } = await client.query(
      'SELECT id FROM members WHERE phone = $1 AND id <> $2',
      [phone, memberId]
    );
    if (dupPhone[0]) {
      throw new AppError('A member with this phone number is already registered.', 409, 'DUPLICATE_PHONE');
    }

    const existing = existingRows[0];
    if (existing.user_id && email) {
      const { rows: dupEmail } = await client.query(
        'SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND id <> $2',
        [email, existing.user_id]
      );
      if (dupEmail[0]) {
        throw new AppError('An account with this email address is already registered.', 409, 'DUPLICATE_EMAIL');
      }
      await client.query(
        `UPDATE users
         SET first_name = $1, middle_name = $2, last_name = $3, email = $4, updated_at = NOW()
         WHERE id = $5`,
        [first_name, middle_name, last_name, email, existing.user_id]
      );
    }

    const { rows: updatedRows } = await client.query(
      `UPDATE members
       SET first_name = $1, middle_name = $2, last_name = $3, email = $4,
           phone = $5, gender_code = $6, birth_date = $7, updated_at = NOW()
       WHERE id = $8
       RETURNING id, user_id, member_code, first_name, middle_name, last_name, email, phone, gender_code, birth_date`,
      [first_name, middle_name, last_name, email, phone, genderCode, birthDate, memberId]
    );

    const updated = updatedRows[0];

    await recordAuditLog(client, {
      actor,
      actionSummary: `Updated profile for member ${formatFullName(updated)} (${updated.member_code})`,
      targetEntity: 'member',
      metadata: { member_id: updated.id, member_code: updated.member_code },
    });

    return {
      ...updated,
      full_name: formatFullName(updated),
      birth_date: toIsoDate(updated.birth_date),
    };
  });
}

async function getMemberSubscriptions(memberId) {
  const { rows: memRows } = await query(
    `SELECT id, member_code, first_name, middle_name, last_name, phone, email
     FROM members WHERE id = $1`,
    [memberId]
  );
  if (!memRows[0]) {
    throw new AppError('Member record not found.', 404, 'MEMBER_NOT_FOUND');
  }

  const { rows } = await query(
    `SELECT ms.*, s.description AS status_description, fr.description AS freeze_reason_description
     FROM member_subscriptions ms
     JOIN membership_statuses s ON s.code = ms.status_code
     LEFT JOIN freeze_reasons fr ON fr.code = ms.freeze_reason_code
     WHERE ms.member_id = $1
     ORDER BY ms.created_at DESC`,
    [memberId]
  );

  return {
    member: {
      ...memRows[0],
      full_name: formatFullName(memRows[0]),
    },
    subscriptions: rows.map(shapeSubscriptionRow),
  };
}

async function getReferenceData() {
  const [statuses, freezeReasons, genders] = await Promise.all([
    query('SELECT code, description FROM membership_statuses ORDER BY code'),
    query('SELECT code, description FROM freeze_reasons ORDER BY code'),
    query('SELECT code, description FROM genders ORDER BY code'),
  ]);
  return {
    membership_statuses: statuses.rows,
    freeze_reasons: freezeReasons.rows,
    genders: genders.rows,
  };
}

module.exports = {
  expireOverdueSubscriptions,
  shapeSubscriptionRow,
  listMembers,
  createWalkInMember,
  updateMember,
  getMemberSubscriptions,
  getReferenceData,
};
