import React, { useEffect, useMemo, useState } from 'react';
import Drawer from '../common/Drawer';
import SvgIcon from '../common/SvgIcon';
import { subscriptionService } from '../../services/member.service';
import { useToast } from '../../context/ToastContext';
import { computeBirVatBreakdown } from '../../utils/vatMath';
import { calculateStackedValidity, formatShortDate } from '../../utils/subscriptionMath';
import { formatPHP } from '../../utils/validators';

export default function SubscriptionDrawer({
  open,
  member,
  activePlans = [],
  onClose,
  onSuccess,
}) {
  const { showToast } = useToast();
  const [planId, setPlanId] = useState('');
  const [notes, setNotes] = useState('');
  const [baseline, setBaseline] = useState({ planId: '', notes: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const defaultPlan = activePlans.find((p) => p.duration_days === 30) || activePlans[0];
    const nextPlanId = defaultPlan?.id || '';
    setPlanId(nextPlanId);
    setNotes('');
    setBaseline({ planId: nextPlanId, notes: '' });
    setError('');
  }, [open, member, activePlans]);

  const isDirty = planId !== baseline.planId || notes !== baseline.notes;

  const selectedPlan = useMemo(
    () => activePlans.find((p) => p.id === planId) || null,
    [activePlans, planId]
  );

  const preview = useMemo(() => {
    if (!selectedPlan) return null;
    const validity = calculateStackedValidity({
      currentActiveSubscription: member?.current_subscription,
      durationDays: selectedPlan.duration_days,
    });
    const vat = computeBirVatBreakdown(selectedPlan.price, selectedPlan.duration_days);
    return { validity, vat };
  }, [selectedPlan, member]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!planId) {
      setError('Please select an active membership plan.');
      return;
    }
    if (notes.trim().length > 250) {
      setError('Enrollment notes cannot exceed 250 characters.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await subscriptionService.enrollOrRenew({
        member_id: member.id,
        plan_id: planId,
        notes: notes.trim(),
      });
      showToast(
        'success',
        res.data.is_stacked
          ? `Membership renewed (date-stacked) for ${member.full_name}.`
          : `Membership activated for ${member.full_name}.`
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
    <Drawer
      open={open}
      title="Enroll or Renew Membership Plan"
      subtitle={member ? `${member.full_name} • ${member.member_code}` : ''}
      isDirty={isDirty}
      onClose={onClose}
      footer={({ requestClose }) => (
        <>
          <button
            type="button"
            onClick={requestClose}
            disabled={submitting}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 text-obsidian hover:bg-gray-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="subscription-drawer-form"
            disabled={submitting || !planId}
            className="px-5 py-2 text-xs font-semibold rounded-lg text-white btn-tactile-royal disabled:opacity-60"
          >
            {submitting
              ? 'Processing...'
              : preview?.validity?.isStacked
              ? 'Confirm Date-Stacked Renewal'
              : 'Activate Membership'}
          </button>
        </>
      )}
    >
      <form id="subscription-drawer-form" onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
            <SvgIcon name="alert" size={16} className="text-red-500 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label htmlFor="sub-plan-select" className="block text-xs font-semibold text-gunmetal mb-1.5">
            Select Active Membership Plan <span className="text-red-500">*</span>
          </label>
          <select
            id="sub-plan-select"
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-300 rounded-lg outline-none focus:border-royal"
          >
            <option value="">Choose a plan...</option>
            {activePlans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name} — {plan.duration_days} {plan.duration_days === 1 ? 'Day' : 'Days'} ({formatPHP(plan.price)})
              </option>
            ))}
          </select>
        </div>

        {preview && (
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gunmetal">
                {preview.validity.isStacked ? 'Date-Stacked Renewal Preview' : 'Immediate Activation Preview'}
              </span>
              {preview.validity.isStacked && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-royal-dark">
                  Zero Days Lost
                </span>
              )}
            </div>

            <div className="pt-2 border-t border-gray-200 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-600">New Plan Start Date</span>
                <span className="font-mono-num font-semibold text-obsidian">
                  {formatShortDate(preview.validity.startDate)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">New Plan End Date</span>
                <span className="font-mono-num font-semibold text-emerald-700">
                  {formatShortDate(preview.validity.endDate)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Total Valid Days from Today</span>
                <span className="font-mono-num font-bold text-royal">
                  {preview.validity.totalDaysFromToday} Days
                </span>
              </div>
              <div className="pt-2 mt-1 border-t border-gray-200 flex justify-between text-gray-600">
                <span>Vatable Sales (Net) / 12% VAT</span>
                <span className="font-mono-num">
                  {formatPHP(preview.vat.netSales)} / {formatPHP(preview.vat.vatAmount)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-obsidian">
                <span>Total Amount (VAT-Inclusive)</span>
                <span className="font-mono-num text-sm text-royal">
                  {formatPHP(preview.vat.grossPrice)}
                </span>
              </div>
            </div>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="sub-notes" className="block text-xs font-semibold text-gunmetal">
              Front-Desk Notes <span className="text-gray-500 font-normal">(Optional)</span>
            </label>
            <span className="text-[11px] font-mono-num text-gray-500">{notes.length}/250</span>
          </div>
          <textarea
            id="sub-notes"
            rows={3}
            maxLength={250}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional receipt or renewal notes..."
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-300 rounded-lg outline-none focus:border-royal resize-none"
          />
        </div>
      </form>
    </Drawer>
  );
}
