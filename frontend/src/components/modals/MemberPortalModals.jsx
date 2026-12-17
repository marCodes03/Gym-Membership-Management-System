import React, { useEffect, useMemo, useState } from 'react';
import Modal from '../common/Modal';
import { memberPortalService } from '../../services/member.service';
import { useToast } from '../../context/ToastContext';
import { computeBirVatBreakdown } from '../../utils/vatMath';
import { calculateStackedValidity, formatShortDate } from '../../utils/subscriptionMath';
import {
  formatPHP,
  isValidPhPhone,
  validateStructuredName,
} from '../../utils/validators';

export function RequestPlanModal({
  open,
  plan,
  currentSubscription = null,
  isRenewal = false,
  onClose,
  onSuccess,
}) {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const preview = useMemo(() => {
    if (!plan) return null;
    const vat = computeBirVatBreakdown(plan.price, plan.duration_days);
    const validity = calculateStackedValidity({
      currentActiveSubscription: currentSubscription,
      durationDays: plan.duration_days,
    });
    return { vat, validity };
  }, [plan, currentSubscription]);

  if (!plan || !preview) return null;

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    try {
      await memberPortalService.submitRequest(plan.id);
      showToast(
        'success',
        `Plan request for '${plan.name}' submitted. Please pay at the front desk for activation.`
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
      title={isRenewal ? 'Request Early Renewal' : 'Request Membership Plan'}
      subtitle="Your request will appear as Pending Approval until activated at the front desk."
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
          <span className="text-gray-500">Plan</span>
          <span className="font-bold text-obsidian">{plan.name}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Duration</span>
          <span className="font-mono-num font-semibold text-obsidian">
            {plan.duration_days} {plan.duration_days === 1 ? 'Day' : 'Days'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">
            {preview.validity.isStacked ? 'Stacked Validity Upon Approval' : 'Estimated Validity'}
          </span>
          <span className="font-mono-num font-semibold text-emerald-700">
            {formatShortDate(preview.validity.startDate)} →{' '}
            {formatShortDate(preview.validity.endDate)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Total Days After Activation</span>
          <span className="font-mono-num font-bold text-royal">
            {preview.validity.totalDaysFromToday} Days
          </span>
        </div>
        <div className="flex justify-between text-gray-600 pt-1.5 border-t border-gray-200">
          <span>Vatable Sales (Net) / 12% VAT</span>
          <span className="font-mono-num">
            {formatPHP(preview.vat.netSales)} / {formatPHP(preview.vat.vatAmount)}
          </span>
        </div>
        <div className="pt-1.5 border-t border-gray-200 flex justify-between font-bold">
          <span className="text-obsidian">Total Amount (VAT-Inclusive)</span>
          <span className="font-mono-num text-sm text-royal">
            {formatPHP(preview.vat.grossPrice)}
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
          onClick={handleSubmit}
          disabled={submitting}
          className="px-4 py-2 text-xs font-semibold rounded-lg text-white btn-tactile-royal disabled:opacity-60"
        >
          {submitting ? 'Submitting...' : 'Submit Plan Request'}
        </button>
      </div>
    </Modal>
  );
}

export function EditMyProfileModal({ open, member, genders = [], onClose, onSuccess }) {
  const { showToast } = useToast();
  const [form, setForm] = useState({
    first_name: '',
    middle_name: '',
    last_name: '',
    phone: '',
    gender_code: 'PREFER_NOT_TO_SAY',
    birth_date: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const genderOptions = genders.length
    ? genders
    : [
        { code: 'MALE', description: 'Male' },
        { code: 'FEMALE', description: 'Female' },
        { code: 'NON_BINARY', description: 'Non-Binary' },
        { code: 'PREFER_NOT_TO_SAY', description: 'Prefer Not to Say' },
      ];

  useEffect(() => {
    if (open && member) {
      setForm({
        first_name: member.first_name || '',
        middle_name: member.middle_name || '',
        last_name: member.last_name || '',
        phone: member.phone || '',
        gender_code: member.gender_code || 'PREFER_NOT_TO_SAY',
        birth_date: member.birth_date || '',
      });
      setErrors({});
    }
  }, [open, member]);

  if (!member) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    const nextErrors = validateStructuredName(form);

    if (!isValidPhPhone(form.phone)) {
      nextErrors.phone = 'Please enter a valid 11-digit mobile number (e.g., 09171234567).';
    }
    if (!form.gender_code) {
      nextErrors.gender_code = 'Please select a gender option.';
    }
    if (form.birth_date) {
      const parsed = new Date(form.birth_date);
      const today = new Date();
      const minAllowed = new Date(today.getFullYear() - 12, today.getMonth(), today.getDate());
      if (Number.isNaN(parsed.getTime()) || parsed > minAllowed) {
        nextErrors.birth_date = 'Please enter a valid birth date (member must be at least 12 years old).';
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      await memberPortalService.updateProfile({
        first_name: form.first_name.trim(),
        middle_name: form.middle_name.trim(),
        last_name: form.last_name.trim(),
        phone: form.phone.trim(),
        gender_code: form.gender_code,
        birth_date: form.birth_date || null,
      });
      showToast('success', 'Your profile has been updated.');
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Edit My Profile"
      subtitle={`${member.member_code} • ${member.email}`}
      onClose={onClose}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {errors.form && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {errors.form}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="mp-first" className="block text-xs font-semibold text-gunmetal mb-1">
              First Name <span className="text-red-500">*</span>
            </label>
            <input
              id="mp-first"
              type="text"
              value={form.first_name}
              onChange={(e) => setForm((p) => ({ ...p, first_name: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg outline-none focus:border-royal"
            />
            {errors.first_name && <p className="mt-1 text-xs text-red-600">{errors.first_name}</p>}
          </div>

          <div>
            <label htmlFor="mp-middle" className="block text-xs font-semibold text-gunmetal mb-1">
              Middle Name <span className="text-gray-500 font-normal">(Optional)</span>
            </label>
            <input
              id="mp-middle"
              type="text"
              value={form.middle_name}
              onChange={(e) => setForm((p) => ({ ...p, middle_name: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg outline-none focus:border-royal"
            />
            {errors.middle_name && (
              <p className="mt-1 text-xs text-red-600">{errors.middle_name}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="mp-last" className="block text-xs font-semibold text-gunmetal mb-1">
            Last Name <span className="text-red-500">*</span>
          </label>
          <input
            id="mp-last"
            type="text"
            value={form.last_name}
            onChange={(e) => setForm((p) => ({ ...p, last_name: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg outline-none focus:border-royal"
          />
          {errors.last_name && <p className="mt-1 text-xs text-red-600">{errors.last_name}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="mp-phone" className="block text-xs font-semibold text-gunmetal mb-1">
              Mobile Phone <span className="text-red-500">*</span>
            </label>
            <input
              id="mp-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg outline-none focus:border-royal"
            />
            {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
          </div>

          <div>
            <label htmlFor="mp-gender" className="block text-xs font-semibold text-gunmetal mb-1">
              Gender <span className="text-red-500">*</span>
            </label>
            <select
              id="mp-gender"
              value={form.gender_code}
              onChange={(e) => setForm((p) => ({ ...p, gender_code: e.target.value }))}
              className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg outline-none focus:border-royal"
            >
              {genderOptions.map((g) => (
                <option key={g.code} value={g.code}>
                  {g.description}
                </option>
              ))}
            </select>
            {errors.gender_code && (
              <p className="mt-1 text-xs text-red-600">{errors.gender_code}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="mp-birth" className="block text-xs font-semibold text-gunmetal mb-1">
            Birth Date <span className="text-gray-500 font-normal">(Optional)</span>
          </label>
          <input
            id="mp-birth"
            type="date"
            value={form.birth_date}
            onChange={(e) => setForm((p) => ({ ...p, birth_date: e.target.value }))}
            className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg outline-none focus:border-royal"
          />
          {errors.birth_date && <p className="mt-1 text-xs text-red-600">{errors.birth_date}</p>}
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
            {submitting ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
