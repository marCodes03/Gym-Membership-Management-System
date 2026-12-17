const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query, withTransaction } = require('../config/db');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config/env');
const { AppError } = require('../middlewares/errorHandler');
const {
  formatFullName,
  validateStructuredName,
  validateEmail,
  normalizePhPhone,
  validatePasswordPolicy,
  validateBirthDate,
} = require('../utils/validators');
const { createAndSendOtp, verifyAndConsumeOtp } = require('./otp.service');
const { dispatchOwnerNotification } = require('./notification.service');
const { recordAuditLog } = require('./audit.service');

function signUserToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role_code: user.role_code,
      email: user.email,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function getDefaultRouteForRole(roleCode) {
  if (roleCode === 'ADMIN' || roleCode === 'OWNER') return '/dashboard';
  if (roleCode === 'STAFF') return '/members';
  return '/member-portal';
}

async function getUserWithMemberProfile(clientOrPool, userId) {
  const runner = clientOrPool && typeof clientOrPool.query === 'function' ? clientOrPool : { query };
  const { rows } = await runner.query(
    `SELECT u.id, u.first_name, u.middle_name, u.last_name, u.email,
            u.role_code, r.description AS role_description,
            u.is_email_verified, u.is_active, u.last_login_at,
            m.id AS member_id, m.member_code, m.qr_token, m.phone, m.gender_code, m.birth_date
     FROM users u
     JOIN roles r ON r.code = u.role_code
     LEFT JOIN members m ON m.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    first_name: row.first_name,
    middle_name: row.middle_name,
    last_name: row.last_name,
    full_name: formatFullName(row),
    email: row.email,
    role_code: row.role_code,
    role_description: row.role_description,
    is_email_verified: row.is_email_verified,
    is_active: row.is_active,
    last_login_at: row.last_login_at,
    default_route: getDefaultRouteForRole(row.role_code),
    member: row.member_id
      ? {
          id: row.member_id,
          member_code: row.member_code,
          qr_token: row.qr_token,
          phone: row.phone,
          gender_code: row.gender_code,
          birth_date: row.birth_date,
        }
      : null,
  };
}

async function login({ email, password }) {
  const normalizedEmail = validateEmail(email, true);
  if (typeof password !== 'string' || !password.trim()) {
    throw new AppError('Please enter your password.', 400, 'MISSING_PASSWORD');
  }

  const { rows } = await query(
    `SELECT u.id, u.first_name, u.middle_name, u.last_name, u.email, u.password_hash,
            u.role_code, r.description AS role_description, u.is_email_verified, u.is_active
     FROM users u
     JOIN roles r ON r.code = u.role_code
     WHERE LOWER(u.email) = $1`,
    [normalizedEmail]
  );

  const user = rows[0];
  if (!user) {
    throw new AppError('Invalid email or password. Please verify your credentials.', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.is_active) {
    throw new AppError(
      'This account has been deactivated. Please contact the gym owner or administrator.',
      403,
      'ACCOUNT_DEACTIVATED'
    );
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new AppError('Invalid email or password. Please verify your credentials.', 401, 'INVALID_CREDENTIALS');
  }

  // Intercept unverified self-registered member and issue a fresh 6-digit OTP
  if (!user.is_email_verified) {
    const otpMeta = await withTransaction((client) =>
      createAndSendOtp(client, {
        userId: user.id,
        email: user.email,
        firstName: user.first_name,
        purposeCode: 'REGISTRATION',
        enforceCooldown: false,
      })
    );
    return {
      requires_otp: true,
      email: user.email,
      message: `Your email address is not yet verified. We sent a 6-digit verification code to ${user.email}.`,
      ...otpMeta,
    };
  }

  await query('UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1', [user.id]);
  const fullUser = await getUserWithMemberProfile(null, user.id);
  const token = signUserToken(fullUser);

  return {
    requires_otp: false,
    token,
    user: fullUser,
  };
}

async function registerPublicMember(payload) {
  const { first_name, middle_name, last_name } = validateStructuredName(payload);
  const email = validateEmail(payload.email, true);
  const phone = normalizePhPhone(payload.phone);
  const genderCode = (payload.gender_code || '').trim().toUpperCase();
  const birthDate = validateBirthDate(payload.birth_date);
  const password = validatePasswordPolicy(payload.password);

  if (payload.confirm_password !== undefined && payload.confirm_password !== password) {
    throw new AppError('Passwords do not match.', 400, 'PASSWORD_MISMATCH');
  }

  const { rows: genderRows } = await query('SELECT code FROM genders WHERE code = $1', [genderCode]);
  if (!genderRows[0]) {
    throw new AppError('Please select a gender option.', 400, 'INVALID_GENDER');
  }

  return withTransaction(async (client) => {
    const { rows: existingEmail } = await client.query(
      'SELECT id, is_email_verified FROM users WHERE LOWER(email) = $1',
      [email]
    );
    if (existingEmail[0] && existingEmail[0].is_email_verified) {
      throw new AppError('An account with this email address is already registered.', 409, 'DUPLICATE_EMAIL');
    }

    const { rows: existingPhone } = await client.query(
      'SELECT id, user_id FROM members WHERE phone = $1',
      [phone]
    );
    if (existingPhone[0] && (!existingEmail[0] || existingPhone[0].user_id !== existingEmail[0].id)) {
      throw new AppError('A member with this phone number is already registered.', 409, 'DUPLICATE_PHONE');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    let userId;

    if (existingEmail[0]) {
      // Update unverified draft user
      userId = existingEmail[0].id;
      await client.query(
        `UPDATE users
         SET first_name = $1, middle_name = $2, last_name = $3, password_hash = $4, updated_at = NOW()
         WHERE id = $5`,
        [first_name, middle_name, last_name, passwordHash, userId]
      );
      await client.query(
        `UPDATE members
         SET first_name = $1, middle_name = $2, last_name = $3, phone = $4, gender_code = $5, birth_date = $6, updated_at = NOW()
         WHERE user_id = $7`,
        [first_name, middle_name, last_name, phone, genderCode, birthDate, userId]
      );
    } else {
      const { rows: insertedUser } = await client.query(
        `INSERT INTO users (first_name, middle_name, last_name, email, password_hash, role_code, is_email_verified, is_active)
         VALUES ($1, $2, $3, $4, $5, 'MEMBER', FALSE, TRUE)
         RETURNING id`,
        [first_name, middle_name, last_name, email, passwordHash]
      );
      userId = insertedUser[0].id;

      await client.query(
        `INSERT INTO members (user_id, first_name, middle_name, last_name, email, phone, gender_code, birth_date, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)`,
        [userId, first_name, middle_name, last_name, email, phone, genderCode, birthDate]
      );
    }

    const otpMeta = await createAndSendOtp(client, {
      userId,
      email,
      firstName: first_name,
      purposeCode: 'REGISTRATION',
      enforceCooldown: false,
    });

    return {
      requires_otp: true,
      email,
      message: `Verification code sent to ${email}. Please enter the 6-digit code within 10 minutes.`,
      ...otpMeta,
    };
  });
}

async function verifyRegistrationOtp({ email, otp_code }) {
  const normalizedEmail = validateEmail(email, true);

  return withTransaction(async (client) => {
    const { rows: userRows } = await client.query(
      `SELECT id, first_name, middle_name, last_name, email, role_code, is_email_verified
       FROM users
       WHERE LOWER(email) = $1
       FOR UPDATE`,
      [normalizedEmail]
    );
    const user = userRows[0];
    if (!user) {
      throw new AppError(`No registered account found for '${normalizedEmail}'. Please check the spelling.`, 404, 'USER_NOT_FOUND');
    }

    await verifyAndConsumeOtp(client, {
      userId: user.id,
      purposeCode: 'REGISTRATION',
      otpCode: otp_code,
    });

    await client.query(
      'UPDATE users SET is_email_verified = TRUE, last_login_at = NOW(), updated_at = NOW() WHERE id = $1',
      [user.id]
    );

    // Assign atomic MEM-YYYY-XXXX member code & QR token if not already assigned
    const { rows: memberRows } = await client.query(
      'SELECT id, member_code FROM members WHERE user_id = $1 FOR UPDATE',
      [user.id]
    );
    let memberId = memberRows[0]?.id || null;
    let memberCode = memberRows[0]?.member_code || null;

    if (memberId && !memberCode) {
      const { rows: seqRows } = await client.query("SELECT nextval('member_code_seq') AS seq");
      const year = new Date().getFullYear();
      memberCode = `MEM-${year}-${String(seqRows[0].seq).padStart(4, '0')}`;
      const qrToken = `MMG-QR-${memberCode}`;
      await client.query(
        'UPDATE members SET member_code = $1, qr_token = $2, updated_at = NOW() WHERE id = $3',
        [memberCode, qrToken, memberId]
      );
    }

    const fullName = formatFullName(user);
    await dispatchOwnerNotification(client, {
      typeCode: 'NEW_REGISTRATION_OR_REQUEST',
      title: `New Member Registered — ${fullName}`,
      message: `${fullName} (${memberCode || 'New Member'}) completed email OTP verification.`,
      relatedMemberId: memberId,
      actionRoute: '/members',
    });

    const fullUser = await getUserWithMemberProfile(client, user.id);
    const token = signUserToken(fullUser);

    return {
      token,
      user: fullUser,
      message: `Email verified! Welcome to Mad Max Gym, ${fullName} (${memberCode}).`,
    };
  });
}

async function resendOtp({ email, purpose_code }) {
  const normalizedEmail = validateEmail(email, true);
  const purpose = (purpose_code || '').trim().toUpperCase();
  if (!['REGISTRATION', 'PASSWORD_RESET'].includes(purpose)) {
    throw new AppError('Invalid verification code purpose specified.', 400, 'INVALID_OTP_PURPOSE');
  }

  return withTransaction(async (client) => {
    const { rows } = await client.query(
      'SELECT id, first_name, email, is_active FROM users WHERE LOWER(email) = $1',
      [normalizedEmail]
    );
    const user = rows[0];
    if (!user) {
      throw new AppError(`No registered account found for '${normalizedEmail}'. Please check the spelling.`, 404, 'USER_NOT_FOUND');
    }
    if (!user.is_active) {
      throw new AppError('This account has been deactivated. Please contact the gym owner or administrator.', 403, 'ACCOUNT_DEACTIVATED');
    }

    const otpMeta = await createAndSendOtp(client, {
      userId: user.id,
      email: user.email,
      firstName: user.first_name,
      purposeCode: purpose,
      enforceCooldown: true,
    });

    return {
      email: user.email,
      message: `A new 6-digit verification code has been sent to ${user.email}.`,
      ...otpMeta,
    };
  });
}

async function requestForgotPasswordOtp({ email }) {
  const normalizedEmail = validateEmail(email, true);

  return withTransaction(async (client) => {
    const { rows } = await client.query(
      'SELECT id, first_name, email, is_active FROM users WHERE LOWER(email) = $1',
      [normalizedEmail]
    );
    const user = rows[0];
    if (!user) {
      throw new AppError(`No registered account found for '${normalizedEmail}'. Please check the spelling.`, 404, 'USER_NOT_FOUND');
    }
    if (!user.is_active) {
      throw new AppError(
        'This account has been deactivated and cannot reset its password. Please contact the administrator.',
        403,
        'ACCOUNT_DEACTIVATED'
      );
    }

    const otpMeta = await createAndSendOtp(client, {
      userId: user.id,
      email: user.email,
      firstName: user.first_name,
      purposeCode: 'PASSWORD_RESET',
      enforceCooldown: false,
    });

    return {
      email: user.email,
      message: `A 6-digit password reset code has been sent to ${user.email}.`,
      ...otpMeta,
    };
  });
}

async function resetPasswordWithOtp({ email, otp_code, new_password, confirm_password }) {
  const normalizedEmail = validateEmail(email, true);
  const validatedPassword = validatePasswordPolicy(new_password);
  if (confirm_password !== undefined && confirm_password !== validatedPassword) {
    throw new AppError('Passwords do not match.', 400, 'PASSWORD_MISMATCH');
  }

  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT u.id, u.first_name, u.middle_name, u.last_name, u.email, u.is_active, r.description AS role_description
       FROM users u
       JOIN roles r ON r.code = u.role_code
       WHERE LOWER(u.email) = $1
       FOR UPDATE`,
      [normalizedEmail]
    );
    const user = rows[0];
    if (!user) {
      throw new AppError(`No registered account found for '${normalizedEmail}'. Please check the spelling.`, 404, 'USER_NOT_FOUND');
    }
    if (!user.is_active) {
      throw new AppError(
        'This account has been deactivated and cannot reset its password. Please contact the administrator.',
        403,
        'ACCOUNT_DEACTIVATED'
      );
    }

    await verifyAndConsumeOtp(client, {
      userId: user.id,
      purposeCode: 'PASSWORD_RESET',
      otpCode: otp_code,
    });

    const passwordHash = await bcrypt.hash(validatedPassword, 10);
    await client.query(
      'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
      [passwordHash, user.id]
    );

    await recordAuditLog(client, {
      actor: user,
      actionSummary: 'Completed Password Reset via Email OTP',
      targetEntity: 'User Account',
      metadata: { email: user.email },
    });

    return {
      message: 'Your password has been reset successfully. You may now sign in with your new password.',
    };
  });
}

async function getReferenceOptions() {
  const [{ rows: roles }, { rows: genders }] = await Promise.all([
    query('SELECT code, description FROM roles ORDER BY code ASC'),
    query('SELECT code, description FROM genders ORDER BY code ASC'),
  ]);
  return { roles, genders };
}

module.exports = {
  login,
  registerPublicMember,
  verifyRegistrationOtp,
  resendOtp,
  requestForgotPasswordOtp,
  resetPasswordWithOtp,
  getUserWithMemberProfile,
  getReferenceOptions,
};
