const { query } = require('../config/db');
const { formatFullName } = require('../utils/validators');

async function recordAuditLog(clientOrPool, { actor, actionSummary, targetEntity, metadata = {} }) {
  const runner = clientOrPool && typeof clientOrPool.query === 'function' ? clientOrPool : { query };
  const actorId = actor?.id || null;
  const actorName = actor ? formatFullName(actor) || actor.email : 'System';
  const actorRole = actor?.role_description || 'System';

  await runner.query(
    `INSERT INTO audit_logs (actor_user_id, actor_name_snapshot, actor_role_description, action_summary, target_entity, metadata)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [actorId, actorName, actorRole, actionSummary, targetEntity, JSON.stringify(metadata)]
  );
}

module.exports = {
  recordAuditLog,
};
