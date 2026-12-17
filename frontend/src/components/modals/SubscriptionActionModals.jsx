import React, { useEffect, useMemo, useState } from 'react';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';
import { SkeletonTable } from '../common/Skeleton';
import { memberService, subscriptionService } from '../../services/member.service';
import { useToast } from '../../context/ToastContext';
import {
  calculateStackedValidity,
  calculateUnfreezeExtension,
  formatShortDate,
} from '../../utils/subscriptionMath';
import { formatPHP } from '../../utils/validators';

export function ApproveRequestModal({ open, member, onClose, onSuccess }) {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const req = member?.pending_request;

  const preview = useMemo(() => {
    if (!req) return null;
    return calculateStackedValidity({
      currentActiveSubscription: member?.current_subscription,
      durationDays: req.duration_days_snapshot,
    });
  }, [req, member]);

  if (!member || !req) return null;

  const handleApprove = async () => {
    setSubmitting(true);
    setError('');
    try {
      await subscriptionService.approve(req.id);
      showToast('success', `${member.full_name}'s ${req.plan_name_snapshot} is now Active.`);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Approve Pending Plan Request"
      subtitle={`${member.full_name} â€¢ ${member.member_code}`}
      onClose={onClose}
      maxWidth="max-w-md"
    >
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-2 text-xs mb-5">
        <div className="flex justify-between">
          <span className="text-gray-500">Requested Plan</span>
          <span className="font-bold text-obsidian">{req.plan_name_snapshot}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Duration</span>
          <span className="font-mono-num font-semibold text-obsidian">
            {req.duration_days_snapshot} Days
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Amount (VAT-Inclusive)</span>
          <span className="font-mono-num font-bold text-royal">
            {formatPHP(req.plan_price_at_purchase)}
          </span>
        </div>
        {preview && (
          <>
            <div className="pt-2 mt-1 border-t border-gray-200 flex justify-between">
              <span className="text-gray-500">
                {preview.isStacked ? 'Stacked Validity' : 'Validity Period'}
              </span>
              <span className="font-mono-num font-semibold text-emerald-700">
                {formatShortDate(preview.startDate)} â†’ {formatShortDate(preview.endDate)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Total Valid Days After Activation</span>
              <span className="font-mono-num font-bold text-royal">
                {preview.totalDaysFromToday} Days
              </span>
            </div>
          </>
        )}
      </div>

      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 text-obsidian hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleApprove}
          disabled={submitting}
          className="px-4 py-2 text-xs font-semibold rounded-lg text-white btn-tactile-royal disabled:opacity-60"
        >
          {submitting ? 'Approving...' : 'Approve & Activate'}
        </button>
      </div>
    </Modal>
  );
}

export function FreezeModal({ open, member, freezeReasons = [], onClose, onSuccess }) {
  const { showToast } = useToast();
  const [reasonCode, setReasonCode] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const sub = member?.current_subscription;

  useEffect(() => {
    if (open) {
      setReasonCode('');
      setNotes('');
      setError('');
    }
  }, [open, member]);

  if (!member || !sub) return null;

  const handleFreeze = async (e) => {
    e.preventDefault();
    if (!reasonCode) {
      setError('Please select a reason for freezing this membership.');
      return;
    }
    if (notes.trim().length > 200) {
      setError('Additional notes cannot exceed 200 characters.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await subscriptionService.freeze(sub.id, {
        freeze_reason_code: reasonCode,
        freeze_notes: notes.trim(),
      });
      showToast('success', `${member.full_name}'s membership is now Frozen.`);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Freeze Membership"
      subtitle={`${member.full_name} â€¢ ${sub.plan_name_snapshot}`}
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleFreeze} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="freeze-reason" className="block text-xs font-semibold text-gunmetal mb-1.5">
            Freeze Reason <span className="text-red-500">*</span>
          </label>
          <select
            id="freeze-reason"
            value={reasonCode}
            onChange={(e) => setReasonCode(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-300 rounded-lg outline-none focus:border-royal"
          >
            <option value="">Select a freeze reason...</option>
            {freezeReasons.map((r) => (
              <option key={r.code} value={r.code}>
                {r.description}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="freeze-notes" className="block text-xs font-semibold text-gunmetal">
              Additional Notes <span className="text-gray-500 font-normal">(Optional)</span>
            </label>
            <span className="text-[11px] font-mono-num text-gray-500">{notes.length}/200</span>
          </div>
          <textarea
            id="freeze-notes"
            rows={3}
            maxLength={200}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional supporting note..."
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-300 rounded-lg outline-none focus:border-royal resize-none"
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 text-obsidian hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-xs font-semibold rounded-lg text-white btn-tactile-royal disabled:opacity-60"
          >
            {submitting ? 'Freezing...' : 'Confirm Freeze'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function UnfreezeModal({ open, member, onClose, onSuccess }) {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const sub = member?.current_subscription;
  const ext = useMemo(() => {
    if (!sub) return null;
    return calculateUnfreezeExtension({
      frozenAt: sub.frozen_at,
      currentEndDate: sub.end_date,
    });
  }, [sub]);

  if (!member || !sub || !ext) return null;

  const handleUnfreeze = async () => {
    setSubmitting(true);
    setError('');
    try {
      await subscriptionService.unfreeze(sub.id);
      showToast(
        'success',
        `${member.full_name}'s membership is Active again (+${ext.elapsedFrozenDays} days extended).`
      );
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Unfreeze Membership"
      subtitle={`${member.full_name} â€¢ ${sub.plan_name_snapshot}`}
      onClose={onClose}
      maxWidth="max-w-md"
    >
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-2 text-xs mb-5">
        <div className="flex justify-between">
          <span className="text-gray-500">Frozen Since</span>
          <span className="font-mono-num font-semibold text-obsidian">
            {formatShortDate(sub.frozen_at)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Freeze Reason</span>
          <span className="font-semibold text-obsidian">
            {sub.freeze_reason_description || 'Approved Hold'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Frozen Days Elapsed</span>
          <span className="font-mono-num font-bold text-royal">
            +{ext.elapsedFrozenDays} {ext.elapsedFrozenDays === 1 ? 'Day' : 'Days'}
          </span>
        </div>
        <div className="pt-2 mt-1 border-t border-gray-200 flex justify-between">
          <span className="text-gray-500">Previous End Date</span>
          <span className="font-mono-num text-gray-600">
            {formatShortDate(ext.previousEndDate)}
          </span>
        </div>
        <div className="flex justify-between font-bold">
          <span className="text-obsidian">New Extended End Date</span>
          <span className="font-mono-num text-emerald-700">
            {formatShortDate(ext.newExtendedEndDate)}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 text-obsidian hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleUnfreeze}
          disabled={submitting}
          className="px-4 py-2 text-xs font-semibold rounded-lg text-white btn-tactile-royal disabled:opacity-60"
        >
          {submitting ? 'Unfreezing...' : 'Confirm Unfreeze'}
        </button>
      </div>
    </Modal>
  );
}

export function CancelSubscriptionModal({ open, member, onClose, onSuccess }) {
  const { showToast } = useToast();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const sub = member?.current_subscription;

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open, member]);

  if (!member || !sub) return null;

  const handleCancel = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 5) {
      setError('Please provide a cancellation reason of at least 5 characters.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await subscriptionService.cancel(sub.id, { cancel_reason: reason.trim() });
      showToast('success', `${member.full_name}'s subscription has been cancelled.`);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Cancel Membership Subscription"
      subtitle={`${member.full_name} â€¢ ${sub.plan_name_snapshot}`}
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleCancel} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="cancel-reason" className="block text-xs font-semibold text-gunmetal mb-1.5">
            Cancellation Reason <span className="text-red-500">*</span>
          </label>
          <textarea
            id="cancel-reason"
            rows={3}
            maxLength={250}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain why this subscription is being cancelled (min 5 characters)..."
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-300 rounded-lg outline-none focus:border-royal resize-none"
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 text-obsidian hover:bg-gray-50"
          >
            Keep Active
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-xs font-semibold rounded-lg text-white bg-red-600 hover:bg-red-700 disabled:opacity-60"
          >
            {submitting ? 'Cancelling...' : 'Cancel Membership'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function MemberHistoryModal({ open, member, onClose }) {
  const [loading, setLoading] = useState(false);
  const [subscriptions, setSubscriptions] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !member) return;
    let active = true;
    setLoading(true);
    setError('');
    memberService
      .getSubscriptions(member.id)
      .then((res) => {
        if (active) setSubscriptions(res.data.subscriptions || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, member]);

  if (!member) return null;

  return (
    <Modal
      open={open}
      title="Subscription History"
      subtitle={`${member.full_name} â€¢ ${member.member_code}`}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <SkeletonTable rows={3} columns={3} />
      ) : subscriptions.length === 0 ? (
        <p className="text-xs text-gray-500 py-6 text-center">
          No subscription records found for this member yet.
        </p>
      ) : (
        <div className="max-h-[60vh] overflow-y-auto divide-y divide-gray-100">
          {subscriptions.map((sub) => (
            <div key={sub.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-obsidian">{sub.plan_name_snapshot}</p>
                  <StatusBadge
                    variant={sub.display_status?.variant || 'inactive'}
                    label={sub.display_status?.label || sub.status_description}
                  />
                </div>
                <p className="text-xs text-gray-500 font-mono-num mt-1">
                  {sub.start_date
                    ? `${formatShortDate(sub.start_date)} â†’ ${formatShortDate(sub.end_date)}`
                    : 'Awaiting activation'}
                  {sub.frozen_days > 0 ? ` â€¢ ${sub.frozen_days} frozen days extended` : ''}
                </p>
                {sub.freeze_reason_description && (
                  <p className="text-xs text-blue-700 mt-0.5">
                    Freeze Reason: {sub.freeze_reason_description}
                  </p>
                )}
                {sub.cancel_reason && (
                  <p className="text-xs text-red-600 mt-0.5">Cancelled: {sub.cancel_reason}</p>
                )}
              </div>
              <div className="text-left sm:text-right shrink-0">
                <p className="text-sm font-bold font-mono-num text-obsidian">
                  {formatPHP(sub.plan_price_at_purchase)}
                </p>
                <p className="text-[11px] font-mono-num text-gray-500">
                  {sub.duration_days_snapshot} Days
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
