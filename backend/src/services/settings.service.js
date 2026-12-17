const { query, withTransaction } = require('../config/db');
const {
  parsePagination,
  buildPaginationMeta,
  validateGymProfileInput,
} = require('../utils/validators');
const { recordAuditLog } = require('./audit.service');

// Security Mandate (UD-024): Never return or store Email SMTP configuration here.
async function getGymProfile() {
  const { rows } = await query(
    `SELECT gym_name, contact_phone, branch_address AS address, operating_hours,
            expiring_soon_days, venue_qr_token, venue_qr_updated_at, updated_at
     FROM gym_settings
     WHERE id = 1`
  );
  return rows[0];
}

async function updateGymProfile(payload, actor) {
  const { gymName, contactPhone, address, operatingHours, expiringSoonDays } =
    validateGymProfileInput(payload);

  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE gym_settings
       SET gym_name = $1,
           contact_phone = $2,
           branch_address = $3,
           operating_hours = COALESCE(NULLIF($4, ''), operating_hours),
           expiring_soon_days = $5,
           updated_at = NOW()
       WHERE id = 1
       RETURNING gym_name, contact_phone, branch_address AS address, operating_hours,
                 expiring_soon_days, venue_qr_token, venue_qr_updated_at, updated_at`,
      [gymName, contactPhone, address, operatingHours, expiringSoonDays]
    );

    await recordAuditLog(client, {
      actor,
      actionSummary: `Updated gym profile settings (${gymName}, alert threshold: ${expiringSoonDays} days)`,
      targetEntity: 'gym_settings',
      metadata: { gym_name: gymName, expiring_soon_days: expiringSoonDays },
    });

    return rows[0];
  });
}

async function listAuditLogs({ page, limit, search }) {
  const pagination = parsePagination({ page, limit: limit || 50 });
  const conditions = [];
  const params = [];

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    const idx = params.length;
    conditions.push(
      `(LOWER(actor_name_snapshot) LIKE $${idx}
        OR LOWER(actor_role_description) LIKE $${idx}
        OR LOWER(action_summary) LIKE $${idx}
        OR LOWER(target_entity) LIKE $${idx})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRes, rowsRes] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total FROM audit_logs ${whereClause}`, params),
    query(
      `SELECT id, actor_user_id, actor_name_snapshot, actor_role_description,
              action_summary, target_entity, metadata, created_at
       FROM audit_logs
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pagination.limit, pagination.offset]
    ),
  ]);

  const total = Number(countRes.rows[0]?.total || 0);

  return {
    audit_logs: rowsRes.rows,
    pagination: buildPaginationMeta({ page: pagination.page, limit: pagination.limit, total }),
  };
}

module.exports = {
  getGymProfile,
  updateGymProfile,
  listAuditLogs,
};
