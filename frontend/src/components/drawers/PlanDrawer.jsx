import React, { useEffect, useMemo, useState } from 'react';
import Drawer from '../common/Drawer';
import SvgIcon from '../common/SvgIcon';
import { planService } from '../../services/plan.service';
import { useToast } from '../../context/ToastContext';
import { computeBirVatBreakdown } from '../../utils/vatMath';
import { formatPHP, validatePlanForm } from '../../utils/validators';

const DURATION_PRESETS = [
  { label: '1 Day', days: 1 },
  { label: '7 Days', days: 7 },
  { label: '15 Days', days: 15 },
  { label: '30 Days', days: 30 },
  { label: '90 Days', days: 90 },
  { label: '180 Days', days: 180 },
  { label: '365 Days', days: 365 },
];

const EMPTY_FORM = {
  name: '',
  duration_days: '30',
  price: '',
  description: '',
  is_active: true,
};

export default function PlanDrawer({
  open,
  mode = 'create',
  plan = null,
  onClose,
  onSuccess,
}) {
  const { showToast } = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [baseline, setBaseline] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && plan) {
      const editState = {
        name: plan.name || '',
        duration_days: String(plan.duration_days || 30),
        price: String(plan.price ?? ''),
        description: plan.description || '',
        is_active: Boolean(plan.is_active),
      };
      setForm(editState);
      setBaseline(editState);
    } else if (mode === 'duplicate' && plan) {
      const dupState = {
        name: `${plan.name} (Copy)`,
        duration_days: String(plan.duration_days || 30),
        price: String(plan.price ?? ''),
        description: plan.description || '',
        is_active: true,
      };
      setForm(dupState);
      // Mark dirty immediately on duplicate so accidental close prompts DirtyGuardModal (AC-03.1)
      setBaseline(EMPTY_FORM);
    } else {
      setForm(EMPTY_FORM);
      setBaseline(EMPTY_FORM);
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

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = validatePlanForm(form);
    const trimmedName = form.name.trim();
    const parsedDays = Number(form.duration_days);
    const parsedPrice = Number(form.price);
    const trimmedDesc = form.description.trim();

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const payload = {
        name: trimmedName,
        duration_days: parsedDays,
        price: Math.round(parsedPrice * 100) / 100,
        description: trimmedDesc,
        is_active: form.is_active,
      };

      if (mode === 'edit' && plan) {
        await planService.update(plan.id, payload);
        showToast('success', `Membership plan '${trimmedName}' updated successfully.`);
      } else {
        await planService.create(payload);
        showToast(
          'success',
          `Membership plan '${trimmedName}' (${parsedDays} ${parsedDays === 1 ? 'Day' : 'Days'} — ${formatPHP(payload.price)}) created successfully.`
        );
      }

      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    mode === 'edit' && plan
      ? `Edit Membership Plan — ${plan.name}`
      : 'Add Membership Plan';

  const subtitle =
    mode === 'edit'
      ? 'Adjust duration, pricing, or description for future enrollments and renewals.'
      : 'Configure a duration-based access tier with automatic 12% BIR VAT calculation.';

  return (
    <Drawer
      open={open}
      title={title}
      subtitle={subtitle}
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
            form="plan-drawer-form"
            disabled={submitting}
            className="px-5 py-2 text-xs font-semibold rounded-lg text-white btn-tactile-royal disabled:opacity-60"
          >
            {submitting ? 'Saving...' : 'Save Plan'}
          </button>
        </>
      )}
    >
      <form id="plan-drawer-form" onSubmit={handleSubmit} className="space-y-5">
        {errors.form && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
            <SvgIcon name="alert" size={16} className="text-red-500 mt-0.5" />
            <span>{errors.form}</span>
          </div>
        )}

        {mode === 'edit' && plan && plan.active_subscribers_count > 0 && (
          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
            Changes to price or duration apply only to new enrollments and future renewals. Existing active member subscriptions keep their original price and expiration date.
          </div>
        )}

        {/* Plan Name */}
        <div>
          <label htmlFor="plan-name" className="block text-xs font-semibold text-gunmetal mb-1.5">
            Plan Name <span className="text-red-500">*</span>
          </label>
          <input
            id="plan-name"
            type="text"
            value={form.name}
            onChange={(e) => setField('name', e.target.value)}
            placeholder="e.g. 15-Days Sprint Access"
            maxLength={80}
            className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-lg outline-none ${
              errors.name
                ? 'border-red-400 focus:border-red-500'
                : 'border-gray-300 focus:border-royal focus:ring-2 focus:ring-royal/15'
            }`}
          />
          {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
        </div>

        {/* Duration + Preset Pills */}
        <div>
          <label htmlFor="plan-duration" className="block text-xs font-semibold text-gunmetal mb-1.5">
            Duration (Days) <span className="text-red-500">*</span>
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {DURATION_PRESETS.map((preset) => {
              const selected = Number(form.duration_days) === preset.days;
              return (
                <button
                  key={preset.days}
                  type="button"
                  onClick={() => setField('duration_days', String(preset.days))}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                    selected
                      ? 'bg-obsidian text-white border-obsidian'
                      : 'bg-gray-50 text-gunmetal border-gray-300 hover:bg-gray-100'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <input
            id="plan-duration"
            type="number"
            min={1}
            max={3650}
            step={1}
            value={form.duration_days}
            onChange={(e) => setField('duration_days', e.target.value)}
            placeholder="Enter whole number of days (1–3650)"
            className={`w-full px-3.5 py-2.5 text-sm font-mono-num bg-white border rounded-lg outline-none ${
              errors.duration_days
                ? 'border-red-400 focus:border-red-500'
                : 'border-gray-300 focus:border-royal focus:ring-2 focus:ring-royal/15'
            }`}
          />
          {errors.duration_days && (
            <p className="mt-1 text-xs text-red-600">{errors.duration_days}</p>
          )}
        </div>

        {/* Price (12% BIR VAT-Inclusive) */}
        <div>
          <label htmlFor="plan-price" className="block text-xs font-semibold text-gunmetal mb-1.5">
            Price in PHP (12% VAT-Inclusive) <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-gray-500">
              ₱
            </span>
            <input
              id="plan-price"
              type="number"
              min="0.01"
              max="500000"
              step="0.01"
              value={form.price}
              onChange={(e) => setField('price', e.target.value)}
              placeholder="1500.00"
              className={`w-full pl-8 pr-3.5 py-2.5 text-sm font-mono-num bg-white border rounded-lg outline-none ${
                errors.price
                  ? 'border-red-400 focus:border-red-500'
                  : 'border-gray-300 focus:border-royal focus:ring-2 focus:ring-royal/15'
              }`}
            />
          </div>
          {errors.price && <p className="mt-1 text-xs text-red-600">{errors.price}</p>}
        </div>

        {/* Live 12% BIR VAT Breakdown Card */}
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gunmetal">
              Live 12% BIR VAT Breakdown
            </span>
            <span className="text-[11px] font-semibold text-royal font-mono-num">
              {formatPHP(vat.dailyRate)} / day
            </span>
          </div>
          <div className="pt-2 border-t border-gray-200 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-gray-600">
              <span>Vatable Sales (Net of VAT)</span>
              <span className="font-mono-num font-medium text-obsidian">
                {formatPHP(vat.netSales)}
              </span>
            </div>
            <div className="flex items-center justify-between text-gray-600">
              <span>12% VAT Amount</span>
              <span className="font-mono-num font-medium text-obsidian">
                {formatPHP(vat.vatAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1.5 border-t border-gray-200 font-semibold text-obsidian">
              <span>Total Plan Price (VAT-Inclusive)</span>
              <span className="font-mono-num text-sm text-royal">
                {formatPHP(vat.grossPrice)}
              </span>
            </div>
          </div>
        </div>

        {/* Description */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="plan-description" className="block text-xs font-semibold text-gunmetal">
              Description <span className="text-gray-500 font-normal">(Optional)</span>
            </label>
            <span className="text-[11px] font-mono-num text-gray-500">
              {form.description.length}/250
            </span>
          </div>
          <textarea
            id="plan-description"
            rows={3}
            maxLength={250}
            value={form.description}
            onChange={(e) => setField('description', e.target.value)}
            placeholder="Describe gym floor access, perks, or validity notes..."
            className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-lg outline-none resize-none ${
              errors.description
                ? 'border-red-400 focus:border-red-500'
                : 'border-gray-300 focus:border-royal focus:ring-2 focus:ring-royal/15'
            }`}
          />
          {errors.description && (
            <p className="mt-1 text-xs text-red-600">{errors.description}</p>
          )}
        </div>

        {/* Status Toggle */}
        <label className="flex items-center gap-3 p-3.5 rounded-lg border border-gray-200 bg-white cursor-pointer">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => setField('is_active', e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 text-royal focus:ring-royal"
          />
          <div>
            <p className="text-xs font-semibold text-obsidian">Active Plan</p>
            <p className="text-[11px] text-gray-500">
              Visible to Gym Members in the Member Portal and available for new enrollments.
            </p>
          </div>
        </label>
      </form>
    </Drawer>
  );
}
