const { query, withTransaction } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const { computeBirVatBreakdown } = require('../utils/vatMath');
const { validatePlanInput } = require('../utils/validators');
const { recordAuditLog } = require('./audit.service');

function shapePlanRow(row) {
  const numericPrice = Number(row.price);
  return {
    id: row.id,
    name: row.name,
    duration_days: Number(row.duration_days),
    price: numericPrice,
    description: row.description || '',
    is_active: Boolean(row.is_active),
    active_subscribers_count: Number(row.active_subscribers_count || 0),
    vat_breakdown: computeBirVatBreakdown(numericPrice, row.duration_days),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function assertUniquePlanName(client, name, excludeId = null) {
  const params = excludeId ? [name, excludeId] : [name];
  const whereExclude = excludeId ? 'AND id <> $2' : '';
  const { rows } = await client.query(
    `SELECT id FROM membership_plans WHERE LOWER(TRIM(name)) = LOWER($1) ${whereExclude}`,
    params
  );
  if (rows[0]) {
    throw new AppError(
      'A membership plan with this name already exists.',
      409,
      'DUPLICATE_PLAN_NAME'
    );
  }
}

async function listPlans({ search, status, requesterRole }) {
  const conditions = [];
  const params = [];

  if (requesterRole === 'MEMBER') {
    conditions.push('p.is_active = TRUE');
  } else if (status === 'ACTIVE') {
    conditions.push('p.is_active = TRUE');
  } else if (status === 'INACTIVE') {
    conditions.push('p.is_active = FALSE');
  }

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    const idx = params.length;
    conditions.push(`(LOWER(p.name) LIKE $${idx} OR LOWER(COALESCE(p.description, '')) LIKE $${idx})`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // Safely check if member_subscriptions exists yet (created in Sprint 3)
  const { rows: regRows } = await query(
    `SELECT to_regclass('public.member_subscriptions') AS tbl`
  );
  const hasSubscriptionsTable = Boolean(regRows[0]?.tbl);

  const subCountExpr = hasSubscriptionsTable
    ? `(SELECT COUNT(*)::int FROM member_subscriptions ms WHERE ms.plan_id = p.id AND ms.status_code = 'ACTIVE')`
    : `0`;

  const totalActiveSubsExpr = hasSubscriptionsTable
    ? `(SELECT COUNT(*)::int FROM member_subscriptions WHERE status_code = 'ACTIVE')`
    : `0`;

  const { rows } = await query(
    `SELECT p.id, p.name, p.duration_days, p.price, p.description, p.is_active,
            p.created_at, p.updated_at,
            ${subCountExpr} AS active_subscribers_count
     FROM membership_plans p
     ${whereClause}
     ORDER BY p.duration_days ASC, p.price ASC, p.name ASC`,
    params
  );

  const plans = rows.map(shapePlanRow);

  // Unfiltered catalog-wide KPI summary strip (Spec US-PLAN-01)
  const { rows: summaryRows } = await query(
    `SELECT COUNT(*)::int AS total_plans,
            COUNT(*) FILTER (WHERE is_active = TRUE)::int AS active_plans,
            ${totalActiveSubsExpr} AS total_active_subscribers,
            MIN(price) AS min_price,
            MAX(price) AS max_price
     FROM membership_plans`
  );

  const summary = summaryRows[0] || {};

  return {
    plans,
    summary: {
      total_plans: Number(summary.total_plans || 0),
      active_plans: Number(summary.active_plans || 0),
      total_active_subscribers: Number(summary.total_active_subscribers || 0),
      min_price: summary.min_price !== null ? Number(summary.min_price) : 0,
      max_price: summary.max_price !== null ? Number(summary.max_price) : 0,
    },
  };
}

async function createPlan(payload, actor) {
  const valid = validatePlanInput(payload);

  return withTransaction(async (client) => {
    await assertUniquePlanName(client, valid.name);

    const { rows } = await client.query(
      `INSERT INTO membership_plans (name, duration_days, price, description, is_active, created_by_user_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, duration_days, price, description, is_active, created_at, updated_at`,
      [valid.name, valid.duration_days, valid.price, valid.description, valid.is_active, actor.id]
    );

    const plan = shapePlanRow({ ...rows[0], active_subscribers_count: 0 });

    await recordAuditLog(client, {
      actor,
      actionSummary: `Created membership plan '${plan.name}' (${plan.duration_days} days, ₱${plan.price.toFixed(2)})`,
      targetEntity: 'membership_plan',
      metadata: { plan_id: plan.id, name: plan.name, duration_days: plan.duration_days, price: plan.price },
    });

    return plan;
  });
}

async function updatePlan(planId, payload, actor) {
  const valid = validatePlanInput(payload);

  return withTransaction(async (client) => {
    const { rows: existing } = await client.query(
      'SELECT id, name FROM membership_plans WHERE id = $1 FOR UPDATE',
      [planId]
    );
    if (!existing[0]) {
      throw new AppError('Membership plan not found.', 404, 'PLAN_NOT_FOUND');
    }

    await assertUniquePlanName(client, valid.name, planId);

    const { rows } = await client.query(
      `UPDATE membership_plans
       SET name = $1, duration_days = $2, price = $3, description = $4, is_active = $5, updated_at = NOW()
       WHERE id = $6
       RETURNING id, name, duration_days, price, description, is_active, created_at, updated_at`,
      [valid.name, valid.duration_days, valid.price, valid.description, valid.is_active, planId]
    );

    const plan = shapePlanRow({ ...rows[0], active_subscribers_count: 0 });

    await recordAuditLog(client, {
      actor,
      actionSummary: `Updated membership plan '${plan.name}' (${plan.duration_days} days, ₱${plan.price.toFixed(2)})`,
      targetEntity: 'membership_plan',
      metadata: { plan_id: plan.id, name: plan.name, duration_days: plan.duration_days, price: plan.price },
    });

    return plan;
  });
}

async function togglePlanStatus(planId, isActive, actor) {
  const nextActive = Boolean(isActive);

  return withTransaction(async (client) => {
    const { rows: existing } = await client.query(
      'SELECT id, name, is_active FROM membership_plans WHERE id = $1 FOR UPDATE',
      [planId]
    );
    if (!existing[0]) {
      throw new AppError('Membership plan not found.', 404, 'PLAN_NOT_FOUND');
    }

    const { rows } = await client.query(
      `UPDATE membership_plans
       SET is_active = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, name, duration_days, price, description, is_active, created_at, updated_at`,
      [nextActive, planId]
    );

    const plan = shapePlanRow({ ...rows[0], active_subscribers_count: 0 });

    await recordAuditLog(client, {
      actor,
      actionSummary: `${nextActive ? 'Activated' : 'Deactivated'} membership plan '${plan.name}'`,
      targetEntity: 'membership_plan',
      metadata: { plan_id: plan.id, name: plan.name, is_active: nextActive },
    });

    return plan;
  });
}

module.exports = {
  listPlans,
  createPlan,
  updatePlan,
  togglePlanStatus,
};
