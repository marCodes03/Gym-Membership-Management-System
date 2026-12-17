import React, { useEffect, useMemo, useState } from 'react';
import MobileSheet from '../common/MobileSheet';
import PasswordInput from '../common/PasswordInput';
import { subscriptionService } from '../../services/member.service';
import { planService } from '../../services/plan.service';
import { staffService } from '../../services/staff.service';
import { useToast } from '../../context/ToastContext';
import { computeBirVatBreakdown } from '../../utils/vatMath';
import { calculateStackedValidity, formatShortDate } from '../../utils/subscriptionMath';
import {
  formatPHP,
  isValidEmail,
  isValidPasswordPolicy,
  PASSWORD_POLICY_MESSAGE,
  validatePlanForm,
  validateStructuredName,
} from '../../utils/validators';

export function MobileSubscriptionSheet({ open, member, activePlans = [], onClose, onSuccess }) {
  const { showToast } = useToast();
  const [planId, setPlanId] = useState('');
  const [notes, setNotes] = useState('');
  const [baseline, setBaseline] = useState({ planId: '', notes: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const def = activePlans.find((p) => p.duration_days === 30) || activePlans[0];
    const nextPlanId = def?.id || '';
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
    return {
      validity: calculateStackedValidity({
        currentActiveSubscription: member?.current_subscription,
        durationDays: selectedPlan.duration_days,
      }),
      vat: computeBirVatBreakdown(selectedPlan.price, selectedPlan.duration_days),
    };
  }, [selectedPlan, member]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!planId) return;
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
    <MobileSheet
      open={open}
      title="Enroll / Renew Plan"
      subtitle={member ? `${member.full_name} • ${member.member_code}` : ''}
      isDirty={isDirty}
      onClose={onClose}
      footer={({ requestClose }) => (
        <>
          <button
            type="button"
            onClick={requestClose}
            className="px-4 py-2.5 rounded-lg text-xs font-semibold border border-gray-300 text-obsidian"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="mob-sub-form"
            disabled={submitting || !planId}
            className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal disabled:opacity-60"
          >
            {submitting ? 'Saving...' : 'Confirm Activation'}
          </button>
        </>
      )}
    >
      <form id="mob-sub-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
          <label htmlFor="ms-plan" className="block text-xs font-semibold text-gunmetal">
            Select Active Plan <span className="text-red-500">*</span>
          </label>
          <select
            id="ms-plan"
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            className="w-full px-3.5 py-3 text-sm bg-white border border-gray-300 rounded-lg"
          >
            {activePlans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.duration_days}d ({formatPHP(p.price)})
              </option>
            ))}
          </select>

          {preview && (
            <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-500">
                  {preview.validity.isStacked ? 'Date-Stacked Validity' : 'Validity'}
                </span>
                <span className="font-mono-num font-semibold text-emerald-700">
                  {formatShortDate(preview.validity.startDate)} →{' '}
                  {formatShortDate(preview.validity.endDate)}
                </span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Net / 12% VAT</span>
                <span className="font-mono-num">
                  {formatPHP(preview.vat.netSales)} / {formatPHP(preview.vat.vatAmount)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-obsidian pt-1 border-t border-gray-200">
                <span>Total (VAT-Inclusive)</span>
                <span className="font-mono-num text-royal">{formatPHP(preview.vat.grossPrice)}</span>
              </div>
            </div>
          )}

          <textarea
            rows={2}
            maxLength={250}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional front-desk notes..."
            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg"
          />
        </div>
      </form>
    </MobileSheet>
  );
}

export function MobileFreezeSheet({ open, member, freezeReasons = [], onClose, onSuccess }) {
  const { showToast } = useToast();
  const [reasonCode, setReasonCode] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setReasonCode('');
      setNotes('');
      setError('');
    }
  }, [open, member]);

  const isDirty = Boolean(reasonCode || notes.trim());

  const handleFreeze = async (e) => {
    e.preventDefault();
    if (!reasonCode) {
      setError('Please select a reason for freezing this membership.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await subscriptionService.freeze(member.current_subscription.id, {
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
    <MobileSheet
      open={open}
      title="Freeze Membership"
      subtitle={member?.full_name || ''}
      isDirty={isDirty}
      onClose={onClose}
      footer={({ requestClose }) => (
        <>
          <button
            type="button"
            onClick={requestClose}
            className="px-4 py-2.5 rounded-lg text-xs font-semibold border border-gray-300 text-obsidian"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="mob-freeze-form"
            disabled={submitting}
            className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal disabled:opacity-60"
          >
            {submitting ? 'Freezing...' : 'Confirm Freeze'}
          </button>
        </>
      )}
    >
      <form id="mob-freeze-form" onSubmit={handleFreeze} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
          <label htmlFor="mf-reason" className="block text-xs font-semibold text-gunmetal">
            Freeze Reason <span className="text-red-500">*</span>
          </label>
          <select
            id="mf-reason"
            value={reasonCode}
            onChange={(e) => setReasonCode(e.target.value)}
            className="w-full px-3.5 py-3 text-sm bg-white border border-gray-300 rounded-lg"
          >
            <option value="">Select a freeze reason...</option>
            {freezeReasons.map((r) => (
              <option key={r.code} value={r.code}>
                {r.description}
              </option>
            ))}
          </select>
          <textarea
            rows={3}
            maxLength={200}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional supporting note..."
            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg"
          />
        </div>
      </form>
    </MobileSheet>
  );
}

export function MobileCancelSubscriptionSheet({ open, member, onClose, onSuccess }) {
  const { showToast } = useToast();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open, member]);

  const handleCancel = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 5) {
      setError('Please provide a cancellation reason of at least 5 characters.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await subscriptionService.cancel(member.current_subscription.id, {
        cancel_reason: reason.trim(),
      });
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
    <MobileSheet
      open={open}
      title="Cancel Membership"
      subtitle={member?.full_name || ''}
      isDirty={Boolean(reason.trim())}
      onClose={onClose}
      footer={({ requestClose }) => (
        <>
          <button
            type="button"
            onClick={requestClose}
            className="px-4 py-2.5 rounded-lg text-xs font-semibold border border-gray-300 text-obsidian"
          >
            Keep Active
          </button>
          <button
            type="submit"
            form="mob-cancel-sub-form"
            disabled={submitting}
            className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white bg-red-600 disabled:opacity-60"
          >
            {submitting ? 'Cancelling...' : 'Cancel Membership'}
          </button>
        </>
      )}
    >
      <form id="mob-cancel-sub-form" onSubmit={handleCancel} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2">
          <label htmlFor="mc-reason" className="block text-xs font-semibold text-gunmetal">
            Cancellation Reason <span className="text-red-500">*</span>
          </label>
          <textarea
            id="mc-reason"
            rows={3}
            maxLength={250}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain why this subscription is being cancelled (min 5 characters)..."
            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg"
          />
        </div>
      </form>
    </MobileSheet>
  );
}

const EMPTY_PLAN = {
  name: '',
  duration_days: '30',
  price: '',
  description: '',
  is_active: true,
};

export function MobilePlanSheet({ open, mode = 'create', plan = null, onClose, onSuccess }) {
  const { showToast } = useToast();
  const [form, setForm] = useState(EMPTY_PLAN);
  const [baseline, setBaseline] = useState(EMPTY_PLAN);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && plan) {
      const next = {
        name: plan.name,
        duration_days: String(plan.duration_days),
        price: String(plan.price),
        description: plan.description || '',
        is_active: Boolean(plan.is_active),
      };
      setForm(next);
      setBaseline(next);
    } else if (mode === 'duplicate' && plan) {
      const next = {
        name: `${plan.name} (Copy)`,
        duration_days: String(plan.duration_days),
        price: String(plan.price),
        description: plan.description || '',
        is_active: true,
      };
      setForm(next);
      setBaseline(EMPTY_PLAN);
    } else {
      setForm(EMPTY_PLAN);
      setBaseline(EMPTY_PLAN);
    }
    setErrors({});
  }, [open, mode, plan]);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(baseline),
    [form, baseline]
  );

  const vat = useMemo(
    () => computeBirVatBreakdown(form.price, form.duration_days),
    [form.price, form.duration_days]
  );

  const handleSave = async (e) => {
    e.preventDefault();
    const nextErrors = validatePlanForm(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        duration_days: Number(form.duration_days),
        price: Number(form.price),
        description: form.description.trim(),
        is_active: form.is_active,
      };
      if (mode === 'edit' && plan) {
        await planService.update(plan.id, payload);
        showToast('success', `Membership plan '${payload.name}' updated.`);
      } else {
        await planService.create(payload);
        showToast('success', `Membership plan '${payload.name}' created.`);
      }
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MobileSheet
      open={open}
      title={mode === 'edit' ? 'Edit Membership Plan' : 'Add Membership Plan'}
      subtitle="12% BIR VAT-Inclusive Duration Tier"
      isDirty={isDirty}
      onClose={onClose}
      footer={({ requestClose }) => (
        <>
          <button
            type="button"
            onClick={requestClose}
            className="px-4 py-2.5 rounded-lg text-xs font-semibold border border-gray-300 text-obsidian"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="mob-plan-form"
            disabled={submitting}
            className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal disabled:opacity-60"
          >
            {submitting ? 'Saving...' : 'Save Plan'}
          </button>
        </>
      )}
    >
      <form id="mob-plan-form" onSubmit={handleSave} className="space-y-4">
        {errors.form && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {errors.form}
          </div>
        )}
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
          <div>
            <label htmlFor="mp-name" className="block text-xs font-semibold text-gunmetal mb-1">
              Plan Name <span className="text-red-500">*</span>
            </label>
            <input
              id="mp-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. 15-Days Sprint Access"
              className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="mp-days" className="block text-xs font-semibold text-gunmetal mb-1">
                Duration (Days) *
              </label>
              <input
                id="mp-days"
                type="number"
                value={form.duration_days}
                onChange={(e) => setForm((p) => ({ ...p, duration_days: e.target.value }))}
                className="w-full px-3.5 py-3 text-sm font-mono-num border border-gray-300 rounded-lg"
              />
              {errors.duration_days && (
                <p className="mt-1 text-xs text-red-600">{errors.duration_days}</p>
              )}
            </div>
            <div>
              <label htmlFor="mp-price" className="block text-xs font-semibold text-gunmetal mb-1">
                Price (₱) *
              </label>
              <input
                id="mp-price"
                type="number"
                step="0.01"
                value={form.price}
                onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                className="w-full px-3.5 py-3 text-sm font-mono-num border border-gray-300 rounded-lg"
              />
              {errors.price && <p className="mt-1 text-xs text-red-600">{errors.price}</p>}
            </div>
          </div>

          <div className="p-3 rounded-lg bg-gray-50 border border-gray-200 text-xs space-y-1">
            <div className="flex justify-between text-gray-600">
              <span>Net Vatable Sales</span>
              <span className="font-mono-num">{formatPHP(vat.netSales)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>12% VAT Amount</span>
              <span className="font-mono-num">{formatPHP(vat.vatAmount)}</span>
            </div>
            <div className="flex justify-between font-bold text-obsidian">
              <span>Daily Effective Rate</span>
              <span className="font-mono-num text-royal">{formatPHP(vat.dailyRate)} / day</span>
            </div>
          </div>

          <textarea
            rows={2}
            maxLength={250}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Optional description..."
            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg"
          />
        </div>
      </form>
    </MobileSheet>
  );
}

const EMPTY_STAFF = {
  first_name: '',
  middle_name: '',
  last_name: '',
  email: '',
  role_code: 'STAFF',
  password: '',
};

export function MobileStaffSheet({ open, availableRoles = [], onClose, onSuccess }) {
  const { showToast } = useToast();
  const [form, setForm] = useState(EMPTY_STAFF);
  const [baseline, setBaseline] = useState(EMPTY_STAFF);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const defRole = availableRoles[0]?.code || 'STAFF';
    const next = { ...EMPTY_STAFF, role_code: defRole };
    setForm(next);
    setBaseline(next);
    setErrors({});
  }, [open, availableRoles]);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(baseline),
    [form, baseline]
  );

  const handleSave = async (e) => {
    e.preventDefault();
    const nextErrors = validateStructuredName(form);
    if (!isValidEmail(form.email)) nextErrors.email = 'Please enter a valid email address.';
    if (!isValidPasswordPolicy(form.password)) nextErrors.password = PASSWORD_POLICY_MESSAGE;
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setSubmitting(true);
    setErrors({});
    try {
      await staffService.create({
        first_name: form.first_name.trim(),
        middle_name: form.middle_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim().toLowerCase(),
        role_code: form.role_code,
        password: form.password,
      });
      showToast('success', 'Team account created successfully.');
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MobileSheet
      open={open}
      title="Add Team Account"
      subtitle="Role-based backoffice account"
      isDirty={isDirty}
      onClose={onClose}
      footer={({ requestClose }) => (
        <>
          <button
            type="button"
            onClick={requestClose}
            className="px-4 py-2.5 rounded-lg text-xs font-semibold border border-gray-300 text-obsidian"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="mob-staff-form"
            disabled={submitting}
            className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal disabled:opacity-60"
          >
            {submitting ? 'Creating...' : 'Create Account'}
          </button>
        </>
      )}
    >
      <form id="mob-staff-form" onSubmit={handleSave} className="space-y-4">
        {errors.form && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {errors.form}
          </div>
        )}
        <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
          <input
            type="text"
            placeholder="First Name *"
            value={form.first_name}
            onChange={(e) => setForm((p) => ({ ...p, first_name: e.target.value }))}
            className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
          />
          {errors.first_name && <p className="text-xs text-red-600">{errors.first_name}</p>}
          <input
            type="text"
            placeholder="Middle Name (Optional)"
            value={form.middle_name}
            onChange={(e) => setForm((p) => ({ ...p, middle_name: e.target.value }))}
            className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
          />
          <input
            type="text"
            placeholder="Last Name *"
            value={form.last_name}
            onChange={(e) => setForm((p) => ({ ...p, last_name: e.target.value }))}
            className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
          />
          {errors.last_name && <p className="text-xs text-red-600">{errors.last_name}</p>}
          <input
            type="email"
            placeholder="Email Address *"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
          />
          {errors.email && <p className="text-xs text-red-600">{errors.email}</p>}
          <select
            value={form.role_code}
            onChange={(e) => setForm((p) => ({ ...p, role_code: e.target.value }))}
            className="w-full px-3.5 py-3 text-sm bg-white border border-gray-300 rounded-lg"
          >
            {availableRoles.map((r) => (
              <option key={r.code} value={r.code}>
                {r.description}
              </option>
            ))}
          </select>
          <PasswordInput
            id="ms-pass"
            label="Initial Password"
            required
            value={form.password}
            onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
            error={errors.password}
            autoComplete="new-password"
          />
        </div>
      </form>
    </MobileSheet>
  );
}
