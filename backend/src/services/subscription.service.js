const { withTransaction } = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const { formatFullName } = require('../utils/validators');
const { calculateStackedValidity, addDays, toIsoDate } = require('../utils/subscriptionMath');
const { shapeSubscriptionRow } = require('./member.service');
const { recordAuditLog } = require('./audit.service');
const { dispatchOwnerNotification } = require('./notification.service');

async function getLatestActiveSubscriptionForUpdate(client, memberId) {
  const { rows } = await client.query(
    `SELECT * FROM member_subscriptions
     WHERE member_id = $1 AND status_code = 'ACTIVE' AND end_date >= (NOW() AT TIME ZONE 'Asia/Manila')::date
     ORDER BY end_date DESC
     LIMIT 1
     FOR UPDATE`,
    [memberId]
  );
  return rows[0] || null;
}

async function lockSubscriptionWithMemberForUpdate(client, subscriptionId) {
  const { rows } = await client.query(
    `SELECT ms.*,
            m.member_code, m.first_name, m.middle_name, m.last_name,
            GREATEST(1, ((NOW() AT TIME ZONE 'Asia/Manila')::date - (ms.frozen_at AT TIME ZONE 'Asia/Manila')::date)) AS manila_elapsed_frozen_days
     FROM member_subscriptions ms
     JOIN members m ON m.id = ms.member_id
     WHERE ms.id = $1
     FOR UPDATE OF ms, m`,
    [subscriptionId]
  );
  return rows[0] || null;
}

async function enrollOrRenew({ member_id, plan_id, notes }, actor) {
  if (!member_id) {
    throw new AppError('Member ID is required.', 400, 'MISSING_MEMBER_ID');
  }
  if (!plan_id) {
    throw new AppError('Please select an active membership plan.', 400, 'MISSING_PLAN_ID');
  }
  const cleanNotes = typeof notes === 'string' ? notes.trim() : '';
  if (cleanNotes.length > 250) {
    throw new AppError('Enrollment notes cannot exceed 250 characters.', 400, 'INVALID_NOTES');
  }

  return withTransaction(async (client) => {
    const { rows: memRows } = await client.query(
      'SELECT id, member_code, first_name, middle_name, last_name FROM members WHERE id = $1 FOR UPDATE',
      [member_id]
    );
    if (!memRows[0]) {
      throw new AppError('Member record not found.', 404, 'MEMBER_NOT_FOUND');
    }
    const member = memRows[0];

    const { rows: planRows } = await client.query(
      'SELECT id, name, duration_days, price, is_active FROM membership_plans WHERE id = $1',
      [plan_id]
    );
    if (!planRows[0] || !planRows[0].is_active) {
      throw new AppError('Please select an active membership plan.', 400, 'INVALID_PLAN');
    }
    const plan = planRows[0];

    const currentActive = await getLatestActiveSubscriptionForUpdate(client, member.id);
    const validity = calculateStackedValidity({
      currentActiveSubscription: currentActive,
      durationDays: plan.duration_days,
    });

    const { rows: inserted } = await client.query(
      `INSERT INTO member_subscriptions (
        member_id, plan_id, plan_name_snapshot, duration_days_snapshot,
        plan_price_at_purchase, status_code, start_date, end_date, notes, approved_by_user_id
      )
      VALUES ($1, $2, $3, $4, $5, 'ACTIVE', $6, $7, $8, $9)
      RETURNING *`,
      [
        member.id,
        plan.id,
        plan.name,
        plan.duration_days,
        plan.price,
        validity.startDate,
        validity.endDate,
        cleanNotes || null,
        actor.id,
      ]
    );

    const subscription = shapeSubscriptionRow(inserted[0]);
    const memberName = formatFullName(member);

    await recordAuditLog(client, {
      actor,
      actionSummary: `${validity.isStacked ? 'Renewed (date-stacked)' : 'Enrolled'} ${memberName} (${member.member_code}) in ${plan.name}`,
      targetEntity: 'member_subscription',
      metadata: {
        subscription_id: subscription.id,
        member_id: member.id,
        plan_id: plan.id,
        is_stacked: validity.isStacked,
        start_date: validity.startDate,
        end_date: validity.endDate,
      },
    });

    if (actor.role_code === 'STAFF') {
      await dispatchOwnerNotification(client, {
        typeCode: 'STAFF_ACTION_AUDIT',
        title: validity.isStacked ? 'Membership Renewed by Staff' : 'Membership Enrolled by Staff',
        message: `${formatFullName(actor)} ${validity.isStacked ? 'renewed' : 'enrolled'} ${memberName} (${member.member_code}) on ${plan.name} (₱${Number(plan.price).toFixed(2)}).`,
        relatedMemberId: member.id,
        actionRoute: '/members',
      });
    }

    return { subscription, is_stacked: validity.isStacked };
  });
}

async function approvePendingRequest(subscriptionId, actor) {
  return withTransaction(async (client) => {
    const pending = await lockSubscriptionWithMemberForUpdate(client, subscriptionId);
    if (!pending) {
      throw new AppError('Subscription request not found.', 404, 'SUBSCRIPTION_NOT_FOUND');
    }
    if (pending.status_code !== 'PENDING') {
      throw new AppError('Only Pending Approval requests can be approved.', 400, 'INVALID_STATUS_TRANSITION');
    }

    const currentActive = await getLatestActiveSubscriptionForUpdate(client, pending.member_id);
    const validity = calculateStackedValidity({
      currentActiveSubscription: currentActive,
      durationDays: pending.duration_days_snapshot,
    });

    const { rows: updatedRows } = await client.query(
      `UPDATE member_subscriptions
       SET status_code = 'ACTIVE',
           start_date = $1,
           end_date = $2,
           approved_by_user_id = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [validity.startDate, validity.endDate, actor.id, subscriptionId]
    );

    const subscription = shapeSubscriptionRow(updatedRows[0]);
    const memberName = formatFullName(pending);

    await recordAuditLog(client, {
      actor,
      actionSummary: `Approved pending ${pending.plan_name_snapshot} request for ${memberName} (${pending.member_code})`,
      targetEntity: 'member_subscription',
      metadata: {
        subscription_id: subscription.id,
        member_id: pending.member_id,
        is_stacked: validity.isStacked,
        start_date: validity.startDate,
        end_date: validity.endDate,
      },
    });

    if (actor.role_code === 'STAFF') {
      await dispatchOwnerNotification(client, {
        typeCode: 'STAFF_ACTION_AUDIT',
        title: 'Plan Request Approved by Staff',
        message: `${formatFullName(actor)} approved ${memberName} (${pending.member_code}) for ${pending.plan_name_snapshot}.`,
        relatedMemberId: pending.member_id,
        actionRoute: '/members',
      });
    }

    return { subscription, is_stacked: validity.isStacked };
  });
}

async function freezeSubscription(subscriptionId, { freeze_reason_code, freeze_notes }, actor) {
  const reasonCode = typeof freeze_reason_code === 'string' ? freeze_reason_code.trim().toUpperCase() : '';
  if (!reasonCode) {
    throw new AppError('Please select a reason for freezing this membership.', 400, 'MISSING_FREEZE_REASON');
  }
  const cleanNotes = typeof freeze_notes === 'string' ? freeze_notes.trim() : '';
  if (cleanNotes.length > 200) {
    throw new AppError('Additional notes cannot exceed 200 characters.', 400, 'INVALID_FREEZE_NOTES');
  }

  return withTransaction(async (client) => {
    const { rows: reasonRows } = await client.query(
      'SELECT code, description FROM freeze_reasons WHERE code = $1',
      [reasonCode]
    );
    if (!reasonRows[0]) {
      throw new AppError('Please select a reason for freezing this membership.', 400, 'INVALID_FREEZE_REASON');
    }

    const sub = await lockSubscriptionWithMemberForUpdate(client, subscriptionId);
    if (!sub) {
      throw new AppError('Subscription not found.', 404, 'SUBSCRIPTION_NOT_FOUND');
    }
    if (sub.status_code !== 'ACTIVE') {
      throw new AppError('Only an Active membership can be frozen.', 400, 'INVALID_STATUS_TRANSITION');
    }

    const { rows: updated } = await client.query(
      `UPDATE member_subscriptions
       SET status_code = 'FROZEN',
           frozen_at = NOW(),
           freeze_reason_code = $1,
           freeze_notes = $2,
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [reasonCode, cleanNotes || null, subscriptionId]
    );

    const subscription = shapeSubscriptionRow({
      ...updated[0],
      freeze_reason_description: reasonRows[0].description,
    });
    const memberName = formatFullName(sub);

    await recordAuditLog(client, {
      actor,
      actionSummary: `Froze ${sub.plan_name_snapshot} for ${memberName} (${sub.member_code}) — ${reasonRows[0].description}`,
      targetEntity: 'member_subscription',
      metadata: {
        subscription_id: subscription.id,
        member_id: sub.member_id,
        freeze_reason_code: reasonCode,
      },
    });

    if (actor.role_code === 'STAFF') {
      await dispatchOwnerNotification(client, {
        typeCode: 'STAFF_ACTION_AUDIT',
        title: 'Membership Frozen by Staff',
        message: `${formatFullName(actor)} froze ${memberName} (${sub.member_code}) — ${reasonRows[0].description}.`,
        relatedMemberId: sub.member_id,
        actionRoute: '/members',
      });
    }

    return { subscription };
  });
}

async function unfreezeSubscription(subscriptionId, actor) {
  return withTransaction(async (client) => {
    const sub = await lockSubscriptionWithMemberForUpdate(client, subscriptionId);
    if (!sub) {
      throw new AppError('Subscription not found.', 404, 'SUBSCRIPTION_NOT_FOUND');
    }
    if (sub.status_code !== 'FROZEN') {
      throw new AppError('Only a Frozen membership can be unfrozen.', 400, 'INVALID_STATUS_TRANSITION');
    }

    // Exact Asia/Manila calendar day elapsed math per AC-04.2
    const elapsedFrozenDays = Math.max(1, Number(sub.manila_elapsed_frozen_days || 1));
    const newExtendedEndDate = addDays(toIsoDate(sub.end_date), elapsedFrozenDays);

    const { rows: updated } = await client.query(
      `UPDATE member_subscriptions
       SET status_code = 'ACTIVE',
           end_date = $1,
           frozen_days = frozen_days + $2,
           frozen_at = NULL,
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [newExtendedEndDate, elapsedFrozenDays, subscriptionId]
    );

    const subscription = shapeSubscriptionRow(updated[0]);
    const memberName = formatFullName(sub);

    await recordAuditLog(client, {
      actor,
      actionSummary: `Unfroze ${sub.plan_name_snapshot} for ${memberName} (${sub.member_code}) (+${elapsedFrozenDays} days extended)`,
      targetEntity: 'member_subscription',
      metadata: {
        subscription_id: subscription.id,
        member_id: sub.member_id,
        elapsed_frozen_days: elapsedFrozenDays,
        new_end_date: newExtendedEndDate,
      },
    });

    if (actor.role_code === 'STAFF') {
      await dispatchOwnerNotification(client, {
        typeCode: 'STAFF_ACTION_AUDIT',
        title: 'Membership Unfrozen by Staff',
        message: `${formatFullName(actor)} unfroze ${memberName} (${sub.member_code}) and extended validity by +${elapsedFrozenDays} day(s).`,
        relatedMemberId: sub.member_id,
        actionRoute: '/members',
      });
    }

    return {
      subscription,
      elapsed_frozen_days: elapsedFrozenDays,
      new_end_date: newExtendedEndDate,
    };
  });
}

async function cancelSubscription(subscriptionId, { cancel_reason }, actor) {
  const cleanReason = typeof cancel_reason === 'string' ? cancel_reason.trim() : '';
  if (cleanReason.length < 5 || cleanReason.length > 250) {
    throw new AppError(
      'Please provide a cancellation reason of at least 5 characters.',
      400,
      'INVALID_CANCEL_REASON'
    );
  }

  return withTransaction(async (client) => {
    const sub = await lockSubscriptionWithMemberForUpdate(client, subscriptionId);
    if (!sub) {
      throw new AppError('Subscription not found.', 404, 'SUBSCRIPTION_NOT_FOUND');
    }
    if (!['ACTIVE', 'FROZEN'].includes(sub.status_code)) {
      throw new AppError(
        'Only an Active or Frozen membership subscription can be cancelled.',
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const { rows: updated } = await client.query(
      `UPDATE member_subscriptions
       SET status_code = 'CANCELLED',
           cancel_reason = $1,
           frozen_at = NULL,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [cleanReason, subscriptionId]
    );

    const subscription = shapeSubscriptionRow(updated[0]);

    await recordAuditLog(client, {
      actor,
      actionSummary: `Cancelled ${sub.plan_name_snapshot} for ${formatFullName(sub)} (${sub.member_code})`,
      targetEntity: 'member_subscription',
      metadata: {
        subscription_id: subscription.id,
        member_id: sub.member_id,
        cancel_reason: cleanReason,
      },
    });

    return { subscription };
  });
}

module.exports = {
  enrollOrRenew,
  approvePendingRequest,
  freezeSubscription,
  unfreezeSubscription,
  cancelSubscription,
};
