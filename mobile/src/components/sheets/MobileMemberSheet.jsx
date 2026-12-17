import React, { useEffect, useMemo, useState } from 'react';
import MobileSheet from '../common/MobileSheet';
import PasswordInput from '../common/PasswordInput';
import SvgIcon from '../common/SvgIcon';
import { memberService } from '../../services/member.service';
import { useToast } from '../../context/ToastContext';
import { computeBirVatBreakdown } from '../../utils/vatMath';
import { calculateStackedValidity, formatShortDate } from '../../utils/subscriptionMath';
import {
  formatFullName,
  formatPHP,
  isValidEmail,
  isValidPasswordPolicy,
  isValidPhPhone,
  PASSWORD_POLICY_MESSAGE,
  validateStructuredName,
} from '../../utils/validators';

const EMPTY = {
  first_name: '',
  middle_name: '',
  last_name: '',
  phone: '',
  gender_code: 'PREFER_NOT_TO_SAY',
  birth_date: '',
  create_portal_login: false,
  email: '',
  password: '',
  plan_id: '',
};

export default function MobileMemberSheet({
  open,
  activePlans = [],
  genders = [],
  onClose,
  onSuccess,
}) {
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(EMPTY);
  const [baseline, setBaseline] = useState(EMPTY);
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
    if (!open) return;
    const defaultPlan = activePlans.find((p) => p.duration_days === 30) || activePlans[0];
    const next = { ...EMPTY, plan_id: defaultPlan?.id || '' };
    setStep(1);
    setForm(next);
    setBaseline(next);
    setErrors({});
  }, [open, activePlans]);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(baseline),
    [form, baseline]
  );

  const selectedPlan = useMemo(
    () => activePlans.find((p) => p.id === form.plan_id) || null,
    [activePlans, form.plan_id]
  );

  const preview = useMemo(() => {
    if (!selectedPlan) return null;
    return {
      validity: calculateStackedValidity({
        currentActiveSubscription: null,
        durationDays: selectedPlan.duration_days,
      }),
      vat: computeBirVatBreakdown(selectedPlan.price, selectedPlan.duration_days),
    };
  }, [selectedPlan]);

  const updateField = (fieldName, fieldValue) => {
    setForm((prev) => ({ ...prev, [fieldName]: fieldValue }));
    if (errors[fieldName]) {
      setErrors((prev) => {
        const nextErrors = { ...prev };
        delete nextErrors[fieldName];
        return nextErrors;
      });
    }
  };

  const handleProceedReview = (e) => {
    e.preventDefault();
    const nextErrors = validateStructuredName(form);
    if (!isValidPhPhone(form.phone)) {
      nextErrors.phone = 'Please enter a valid 11-digit mobile number (e.g., 09171234567).';
    }
    if (form.create_portal_login) {
      if (!isValidEmail(form.email)) nextErrors.email = 'Please enter a valid email address.';
      if (!isValidPasswordPolicy(form.password)) nextErrors.password = PASSWORD_POLICY_MESSAGE;
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setStep(2);
  };

  const handleConfirmActivate = async () => {
    setSubmitting(true);
    setErrors({});
    try {
      const res = await memberService.create({
        first_name: form.first_name.trim(),
        middle_name: form.middle_name.trim(),
        last_name: form.last_name.trim(),
        phone: form.phone.trim(),
        gender_code: form.gender_code,
        birth_date: form.birth_date || null,
        create_portal_login: form.create_portal_login,
        email: form.email.trim().toLowerCase() || null,
        password: form.create_portal_login ? form.password : null,
        plan_id: form.plan_id || null,
      });
      showToast(
        'success',
        `Member ${res.data.member.full_name} (${res.data.member.member_code}) activated.`
      );
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const genderLabel =
    genderOptions.find((g) => g.code === form.gender_code)?.description || form.gender_code;

  return (
    <MobileSheet
      open={open}
      title={step === 1 ? 'Register Walk-In Member' : 'Review & Confirm Activation'}
      subtitle={
        step === 1
          ? 'Step 1 of 2 — Member & Plan Details'
          : 'Step 2 of 2 — Verify before activating'
      }
      isDirty={isDirty}
      onClose={onClose}
      footer={({ requestClose }) =>
        step === 1 ? (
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
              form="mob-member-form"
              className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal"
            >
              Proceed to Review →
            </button>
          </>
        ) : (
          <div className="w-full flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setStep(1)}
              className="px-4 py-2.5 rounded-lg text-xs font-semibold border border-gray-300 text-obsidian"
            >
              ← Back to Edit
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmActivate}
              className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal disabled:opacity-60"
            >
              {submitting ? 'Activating...' : 'Confirm & Activate Member'}
            </button>
          </div>
        )
      }
    >
      {errors.form && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {errors.form}
        </div>
      )}

      {step === 1 ? (
        <form id="mob-member-form" onSubmit={handleProceedReview} className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3.5">
            <div>
              <label htmlFor="mm-first" className="block text-xs font-semibold text-gunmetal mb-1">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                id="mm-first"
                type="text"
                value={form.first_name}
                onChange={(e) => updateField('first_name', e.target.value)}
                placeholder="e.g. Marco"
                className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
              />
              {errors.first_name && <p className="mt-1 text-xs text-red-600">{errors.first_name}</p>}
            </div>

            <div>
              <label htmlFor="mm-middle" className="block text-xs font-semibold text-gunmetal mb-1">
                Middle Name <span className="text-gray-500 font-normal">(Optional)</span>
              </label>
              <input
                id="mm-middle"
                type="text"
                value={form.middle_name}
                onChange={(e) => updateField('middle_name', e.target.value)}
                placeholder="e.g. Reyes"
                className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="mm-last" className="block text-xs font-semibold text-gunmetal mb-1">
                Last Name <span className="text-red-500">*</span>
              </label>
              <input
                id="mm-last"
                type="text"
                value={form.last_name}
                onChange={(e) => updateField('last_name', e.target.value)}
                placeholder="e.g. Santos"
                className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
              />
              {errors.last_name && <p className="mt-1 text-xs text-red-600">{errors.last_name}</p>}
            </div>

            <div>
              <label htmlFor="mm-phone" className="block text-xs font-semibold text-gunmetal mb-1">
                Mobile Phone <span className="text-red-500">*</span>
              </label>
              <input
                id="mm-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="09171234567"
                className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
              />
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
            </div>

            <div>
              <label htmlFor="mm-gender" className="block text-xs font-semibold text-gunmetal mb-1">
                Gender <span className="text-red-500">*</span>
              </label>
              <select
                id="mm-gender"
                value={form.gender_code}
                onChange={(e) => updateField('gender_code', e.target.value)}
                className="w-full px-3.5 py-3 text-sm bg-white border border-gray-300 rounded-lg"
              >
                {genderOptions.map((g) => (
                  <option key={g.code} value={g.code}>
                    {g.description}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="mm-birth" className="block text-xs font-semibold text-gunmetal mb-1">
                Birth Date <span className="text-gray-500 font-normal">(Optional)</span>
              </label>
              <input
                id="mm-birth"
                type="date"
                value={form.birth_date}
                onChange={(e) => updateField('birth_date', e.target.value)}
                className="w-full px-3.5 py-3 text-sm bg-white border border-gray-300 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="mm-plan" className="block text-xs font-semibold text-gunmetal mb-1">
                Initial Membership Plan
              </label>
              <select
                id="mm-plan"
                value={form.plan_id}
                onChange={(e) => updateField('plan_id', e.target.value)}
                className="w-full px-3.5 py-3 text-sm bg-white border border-gray-300 rounded-lg"
              >
                <option value="">Profile Only — Enroll Later</option>
                {activePlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.duration_days}d — {formatPHP(p.price)})
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-start gap-3 pt-2 border-t border-gray-100">
              <input
                type="checkbox"
                checked={form.create_portal_login}
                onChange={(e) => updateField('create_portal_login', e.target.checked)}
                className="mt-1 w-4 h-4 rounded border-gray-300 text-royal"
              />
              <span className="text-xs font-semibold text-obsidian">
                Also create Member Portal login account
              </span>
            </label>

            {form.create_portal_login && (
              <div className="space-y-3 pt-2">
                <div>
                  <label htmlFor="mm-email" className="block text-xs font-semibold text-gunmetal mb-1">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="mm-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="member@example.com"
                    className="w-full px-3.5 py-3 text-sm border border-gray-300 rounded-lg"
                  />
                  {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
                </div>
                <PasswordInput
                  id="mm-pass"
                  label="Initial Password"
                  required
                  value={form.password}
                  onChange={(e) => updateField('password', e.target.value)}
                  error={errors.password}
                  autoComplete="new-password"
                />
              </div>
            )}
          </div>
        </form>
      ) : (
        /* Step 2: Mandatory Review & Confirm Before Activating (UD-021) */
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-obsidian flex items-start gap-2">
            <SvgIcon name="check-circle" size={16} className="text-royal mt-0.5" />
            <span>Verify member details and selected plan before activating.</span>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2 text-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gunmetal">
              Member Details
            </p>
            <div className="flex justify-between pt-2 border-t border-gray-100">
              <span className="text-gray-500">Full Name</span>
              <span className="font-bold text-obsidian">{formatFullName(form)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Mobile Phone</span>
              <span className="font-mono-num font-semibold text-obsidian">{form.phone.trim()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Gender</span>
              <span className="text-obsidian">{genderLabel}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Portal Account</span>
              <span className="font-semibold text-obsidian">
                {form.create_portal_login ? form.email.trim().toLowerCase() : 'Walk-In Only'}
              </span>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2 text-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gunmetal">
              Selected Plan &amp; 12% BIR VAT
            </p>
            {selectedPlan && preview ? (
              <>
                <div className="flex justify-between pt-2 border-t border-gray-100">
                  <span className="text-gray-500">Plan</span>
                  <span className="font-bold text-obsidian">{selectedPlan.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Validity</span>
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
                <div className="flex justify-between pt-2 border-t border-gray-100 font-bold">
                  <span className="text-obsidian">Total (VAT-Inclusive)</span>
                  <span className="font-mono-num text-sm text-royal">
                    {formatPHP(preview.vat.grossPrice)}
                  </span>
                </div>
              </>
            ) : (
              <p className="pt-2 border-t border-gray-100 text-gray-600">
                Profile Only — No initial plan selected.
              </p>
            )}
          </div>
        </div>
      )}
    </MobileSheet>
  );
}
