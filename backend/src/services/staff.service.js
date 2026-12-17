const bcrypt = require('bcryptjs');
const { query, withTransaction } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const {
  formatFullName,
  validateStructuredName,
  validateEmail,
  validatePasswordPolicy,
  parsePagination,
} = require('../utils/validators');
const { recordAuditLog } = require('./audit.service');

const BACKOFFICE_ROLES = ['ADMIN', 'OWNER', 'STAFF'];

async function listBackofficeAccounts({ search = '', role_code = 'ALL', page, limit }) {
  const pag = parsePagination({ page, limit });
  const conditions = ["u.role_code IN ('ADMIN', 'OWNER', 'STAFF')"];
  const params = [];

  if (role_code && role_code !== 'ALL' && BACKOFFICE_ROLES.includes(role_code)) {
    params.push(role_code);
    conditions.push(`u.role_code = $${params.length}`);
  }

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    const idx = params.length;
    conditions.push(
      `(LOWER(u.first_name || ' ' || COALESCE(u.middle_name || ' ', '') || u.last_name) LIKE $${idx} OR LOWER(u.email) LIKE $${idx})`
    );
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const countRes = await query(`SELECT COUNT(*)::int AS total FROM users u ${whereClause}`, params);
  const total = countRes.rows[0].total;

  params.push(pag.limit, pag.offset);
  const { rows } = await query(
    `SELECT u.id, u.first_name, u.middle_name, u.last_name, u.email,
            u.role_code, r.description AS role_description,
            u.is_active, u.last_login_at, u.created_at
     FROM users u
     JOIN roles r ON r.code = u.role_code
     ${whereClause}
     ORDER BY CASE u.role_code WHEN 'ADMIN' THEN 1 WHEN 'OWNER' THEN 2 ELSE 3 END, u.created_at ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  const items = rows.map((row) => ({
    ...row,
    full_name: formatFullName(row),
  }));

  return {
    items,
    pagination: {
      total,
      page: pag.page,
      limit: pag.limit,
      totalPages: Math.max(1, Math.ceil(total / pag.limit)),
      hasMore: pag.offset + items.length < total,
    },
  };
}

async function createBackofficeAccount(actor, payload) {
  const { first_name, middle_name, last_name } = validateStructuredName(payload);
  const email = validateEmail(payload.email, true);
  const roleCode = (payload.role_code || '').trim().toUpperCase();
  const password = validatePasswordPolicy(payload.password);

  if (!BACKOFFICE_ROLES.includes(roleCode)) {
    throw new AppError('Please select a valid role.', 400, 'INVALID_ROLE');
  }

  // Enforce ADMIN vs OWNER hierarchy
  if (actor.role_code === 'OWNER' && roleCode !== 'STAFF') {
    throw new AppError(
      'Only an Administrator can create or modify Gym Owner and Administrator accounts.',
      403,
      'ROLE_HIERARCHY_FORBIDDEN'
    );
  }

  return withTransaction(async (client) => {
    const { rows: dupRows } = await client.query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
    if (dupRows[0]) {
      throw new AppError('An account with this email address already exists.', 409, 'DUPLICATE_EMAIL');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const { rows: createdRows } = await client.query(
      `INSERT INTO users (first_name, middle_name, last_name, email, password_hash, role_code, is_email_verified, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, TRUE)
       RETURNING id, first_name, middle_name, last_name, email, role_code, is_active, created_at`,
      [first_name, middle_name, last_name, email, passwordHash, roleCode]
    );

    const { rows: roleRows } = await client.query('SELECT description FROM roles WHERE code = $1', [roleCode]);
    const roleDescription = roleRows[0]?.description || roleCode;
    const created = {
      ...createdRows[0],
      role_description: roleDescription,
      full_name: formatFullName(createdRows[0]),
    };

    await recordAuditLog(client, {
      actor,
      actionSummary: `Created ${roleDescription} Account for ${created.full_name}`,
      targetEntity: 'User Account',
      metadata: { target_user_id: created.id, role_code: roleCode, email },
    });

    return created;
  });
}

async function updateBackofficeAccount(actor, targetId, payload) {
  return withTransaction(async (client) => {
    const { rows: existingRows } = await client.query(
      `SELECT u.*, r.description AS role_description
       FROM users u
       JOIN roles r ON r.code = u.role_code
       WHERE u.id = $1 AND u.role_code IN ('ADMIN', 'OWNER', 'STAFF')
       FOR UPDATE`,
      [targetId]
    );
    const existing = existingRows[0];
    if (!existing) {
      throw new AppError('The requested staff account was not found.', 404, 'USER_NOT_FOUND');
    }

    // Owner cannot modify ADMIN or OWNER accounts
    if (actor.role_code === 'OWNER' && existing.role_code !== 'STAFF') {
      throw new AppError(
        'Only an Administrator can create or modify Gym Owner and Administrator accounts.',
        403,
        'ROLE_HIERARCHY_FORBIDDEN'
      );
    }

    const { first_name, middle_name, last_name } = validateStructuredName({
      first_name: payload.first_name !== undefined ? payload.first_name : existing.first_name,
      middle_name: payload.middle_name !== undefined ? payload.middle_name : existing.middle_name,
      last_name: payload.last_name !== undefined ? payload.last_name : existing.last_name,
    });

    const email = payload.email !== undefined ? validateEmail(payload.email, true) : existing.email;
    const roleCode = payload.role_code !== undefined ? payload.role_code.trim().toUpperCase() : existing.role_code;
    const isActive = payload.is_active !== undefined ? Boolean(payload.is_active) : existing.is_active;

    if (!BACKOFFICE_ROLES.includes(roleCode)) {
      throw new AppError('Please select a valid role.', 400, 'INVALID_ROLE');
    }
    if (actor.role_code === 'OWNER' && roleCode !== 'STAFF') {
      throw new AppError(
        'Only an Administrator can create or modify Gym Owner and Administrator accounts.',
        403,
        'ROLE_HIERARCHY_FORBIDDEN'
      );
    }

    // Self-Lockout Guard
    if (actor.id === targetId && (!isActive || roleCode !== existing.role_code)) {
      throw new AppError('You cannot deactivate or demote your own active account.', 400, 'SELF_LOCKOUT_PREVENTED');
    }

    if (email !== existing.email.toLowerCase()) {
      const { rows: dupRows } = await client.query(
        'SELECT id FROM users WHERE LOWER(email) = $1 AND id <> $2',
        [email, targetId]
      );
      if (dupRows[0]) {
        throw new AppError('An account with this email address already exists.', 409, 'DUPLICATE_EMAIL');
      }
    }

    const { rows: updatedRows } = await client.query(
      `UPDATE users
       SET first_name = $1, middle_name = $2, last_name = $3, email = $4, role_code = $5, is_active = $6, updated_at = NOW()
       WHERE id = $7
       RETURNING id, first_name, middle_name, last_name, email, role_code, is_active, last_login_at, updated_at`,
      [first_name, middle_name, last_name, email, roleCode, isActive, targetId]
    );

    const { rows: roleRows } = await client.query('SELECT description FROM roles WHERE code = $1', [roleCode]);
    const updated = {
      ...updatedRows[0],
      role_description: roleRows[0]?.description || roleCode,
      full_name: formatFullName(updatedRows[0]),
    };

    await recordAuditLog(client, {
      actor,
      actionSummary: `Updated Account Details for ${updated.full_name}`,
      targetEntity: 'User Account',
      metadata: { target_user_id: updated.id, is_active: isActive, role_code: roleCode },
    });

    return updated;
  });
}

async function resetBackofficePassword(actor, targetId, { password, confirm_password }) {
  const validPass = validatePasswordPolicy(password);
  if (confirm_password !== undefined && confirm_password !== validPass) {
    throw new AppError('Passwords do not match.', 400, 'PASSWORD_MISMATCH');
  }

  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT id, first_name, middle_name, last_name, email, role_code
       FROM users
       WHERE id = $1 AND role_code IN ('ADMIN', 'OWNER', 'STAFF')
       FOR UPDATE`,
      [targetId]
    );
    const target = rows[0];
    if (!target) {
      throw new AppError('The requested staff account was not found.', 404, 'USER_NOT_FOUND');
    }

    if (actor.role_code === 'OWNER' && target.role_code !== 'STAFF') {
      throw new AppError(
        'Only an Administrator can create or modify Gym Owner and Administrator accounts.',
        403,
        'ROLE_HIERARCHY_FORBIDDEN'
      );
    }

    const passwordHash = await bcrypt.hash(validPass, 10);
    await client.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [
      passwordHash,
      targetId,
    ]);

    const fullName = formatFullName(target);
    await recordAuditLog(client, {
      actor,
      actionSummary: `Reset Password for ${fullName}`,
      targetEntity: 'User Account',
      metadata: { target_user_id: target.id, email: target.email },
    });

    return {
      message: `Password updated successfully for ${fullName}.`,
    };
  });
}

module.exports = {
  listBackofficeAccounts,
  createBackofficeAccount,
  updateBackofficeAccount,
  resetBackofficePassword,
};
