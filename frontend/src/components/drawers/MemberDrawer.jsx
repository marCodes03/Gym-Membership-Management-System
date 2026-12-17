import React, { useEffect, useMemo, useState } from 'react';
import Drawer from '../common/Drawer';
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

const EMPTY_FORM = {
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

export default function MemberDrawer({
  open,
  mode = 'create',
  member = null,
  activePlans = [],
  genders = [],
  onClose,
  onSuccess,
}) {
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(EMPTY_FORM);
  const [baseline, setBaseline] = useState(EMPTY_FORM);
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
    setStep(1);
    setErrors({});
    if (mode === 'edit' && member) {
      const next = {
        first_name: member.first_name || '',
        middle_name: member.middle_name || '',
        last_name: member.last_name || '',
        phone: member.phone || '',
        gender_code: member.gender_code || 'PREFER_NOT_TO_SAY',
        birth_date: member.birth_date || '',
        create_portal_login: false,
        email: member.email || '',
        password: '',
        plan_id: '',
      };
      setForm(next);
      setBaseline(next);
    } else {
      const defaultPlan = activePlans.find((p) => p.duration_days === 30) || activePlans[0];
      const next = { ...EMPTY_FORM, plan_id: defaultPlan?.id || '' };
      setForm(next);
      setBaseline(next);
    }
  }, [open, mode, member, activePlans]);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(baseline),
    [form, baseline]
  );

  const selectedPlan = useMemo(
    () => activePlans.find((p) => p.id === form.plan_id) || null,
    [activePlans, form.plan_id]
  );

  const selectedGenderLabel = useMemo(() => {
    const found = genderOptions.find((g) => g.code === form.gender_code);
    return found ? found.description : form.gender_code;
  }, [genderOptions, form.gender_code]);

  const planPreview = useMemo(() => {
    if (!selectedPlan) return null;
    const validity = calculateStackedValidity({
      currentActiveSubscription: null,
      durationDays: selectedPlan.duration_days,
    });
    const vat = computeBirVatBreakdown(selectedPlan.price, selectedPlan.duration_days);
    return { validity, vat };
  }, [selectedPlan]);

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

  const validateStep1 = () => {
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
    if (mode === 'create' && form.create_portal_login) {
      if (!isValidEmail(form.email)) {
        nextErrors.email = 'Please enter a valid email address.';
      }
      if (!isValidPasswordPolicy(form.password)) {
        nextErrors.password = PASSWORD_POLICY_MESSAGE;
      }
    } else if (form.email.trim() && !isValidEmail(form.email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleProceedToReview = (e) => {
    e.preventDefault();
    if (!validateStep1()) return;
    setStep(2);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!validateStep1()) return;
    setSubmitting(true);
    setErrors({});
    try {
      await memberService.update(member.id, {
        first_name: form.first_name.trim(),
        middle_name: form.middle_name.trim(),
        last_name: form.last_name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim().toLowerCase() || null,
        gender_code: form.gender_code,
        birth_date: form.birth_date || null,
      });
      showToast('success', 'Member details updated successfully.');
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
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
      const created = res.data.member;
      showToast(
        'success',
        `Member ${created.full_name} (${created.member_code}) registered${
          res.data.subscription ? ` and ${res.data.subscription.plan_name_snapshot} activated` : ''
        }.`
      );
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    mode === 'edit'
      ? `Edit Member — ${member?.full_name || ''}`
      : step === 1
      ? 'Register Walk-In Member'
      : 'Review & Confirm Member Activation';

  const subtitle =
    mode === 'edit'
      ? 'Update structured name, contact details, or demographics.'
      : step === 1
      ? 'Step 1 of 2 — Enter member profile details and select an initial plan.'
      : 'Step 2 of 2 — Verify all details carefully before activating and confirming.';

  return (
    <Drawer
      open={open}
      title={title}
      subtitle={subtitle}
      isDirty={isDirty}
      onClose={onClose}
      footer={({ requestClose }) =>
        mode === 'edit' ? (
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
              form="member-drawer-form"
              disabled={submitting}
              className="px-5 py-2 text-xs font-semibold rounded-lg text-white btn-tactile-royal disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </>
        ) : step === 1 ? (
          <>
            <button
              type="button"
              onClick={requestClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 text-obsidian hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="member-drawer-form"
              className="px-5 py-2 text-xs font-semibold rounded-lg text-white btn-tactile-royal"
            >
              Proceed to Review →
            </button>
          </>
        ) : (
          <div className="w-full flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setErrors({});
                setStep(1);
              }}
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 text-obsidian hover:bg-gray-100"
            >
              ← Back to Edit Details
            </button>
            <button
              type="button"
              onClick={handleConfirmActivate}
              disabled={submitting}
              className="px-5 py-2 text-xs font-semibold rounded-lg text-white btn-tactile-royal disabled:opacity-60"
            >
              {submitting ? 'Activating...' : 'Confirm & Activate Member'}
            </button>
          </div>
        )
      }
    >
      {errors.form && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
          <SvgIcon name="alert" size={16} className="text-red-500 mt-0.5" />
          <span>{errors.form}</span>
        </div>
      )}

      {step === 1 || mode === 'edit' ? (
        <form
          id="member-drawer-form"
          onSubmit={mode === 'edit' ? handleSaveEdit : handleProceedToReview}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="mem-first" className="block text-xs font-semibold text-gunmetal mb-1.5">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                id="mem-first"
                type="text"
                value={form.first_name}
                onChange={(e) => setField('first_name', e.target.value)}
                placeholder="e.g. Marco"
                className={`w-full px-3.5 py-2.5 text-sm border rounded-lg outline-none ${
                  errors.first_name ? 'border-red-400' : 'border-gray-300 focus:border-royal'
                }`}
              />
              {errors.first_name && <p className="mt-1 text-xs text-red-600">{errors.first_name}</p>}
            </div>

            <div>
              <label htmlFor="mem-middle" className="block text-xs font-semibold text-gunmetal mb-1.5">
                Middle Name <span className="text-gray-500 font-normal">(Optional)</span>
              </label>
              <input
                id="mem-middle"
                type="text"
                value={form.middle_name}
                onChange={(e) => setField('middle_name', e.target.value)}
                placeholder="e.g. Reyes"
                className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg outline-none focus:border-royal"
              />
              {errors.middle_name && <p className="mt-1 text-xs text-red-600">{errors.middle_name}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="mem-last" className="block text-xs font-semibold text-gunmetal mb-1.5">
              Last Name <span className="text-red-500">*</span>
            </label>
            <input
              id="mem-last"
              type="text"
              value={form.last_name}
              onChange={(e) => setField('last_name', e.target.value)}
              placeholder="e.g. Santos"
              className={`w-full px-3.5 py-2.5 text-sm border rounded-lg outline-none ${
                errors.last_name ? 'border-red-400' : 'border-gray-300 focus:border-royal'
              }`}
            />
            {errors.last_name && <p className="mt-1 text-xs text-red-600">{errors.last_name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="mem-phone" className="block text-xs font-semibold text-gunmetal mb-1.5">
                Mobile Phone <span className="text-red-500">*</span>
              </label>
              <input
                id="mem-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setField('phone', e.target.value)}
                placeholder="09171234567"
                className={`w-full px-3.5 py-2.5 text-sm border rounded-lg outline-none ${
                  errors.phone ? 'border-red-400' : 'border-gray-300 focus:border-royal'
                }`}
              />
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
            </div>

            <div>
              <label htmlFor="mem-gender" className="block text-xs font-semibold text-gunmetal mb-1.5">
                Gender <span className="text-red-500">*</span>
              </label>
              <select
                id="mem-gender"
                value={form.gender_code}
                onChange={(e) => setField('gender_code', e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-300 rounded-lg outline-none focus:border-royal"
              >
                {genderOptions.map((g) => (
                  <option key={g.code} value={g.code}>
                    {g.description}
                  </option>
                ))}
              </select>
              {errors.gender_code && <p className="mt-1 text-xs text-red-600">{errors.gender_code}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="mem-birth" className="block text-xs font-semibold text-gunmetal mb-1.5">
                Birth Date <span className="text-gray-500 font-normal">(Optional)</span>
              </label>
              <input
                id="mem-birth"
                type="date"
                value={form.birth_date}
                onChange={(e) => setField('birth_date', e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-300 rounded-lg outline-none focus:border-royal"
              />
              {errors.birth_date && <p className="mt-1 text-xs text-red-600">{errors.birth_date}</p>}
            </div>

            {(mode === 'edit' || !form.create_portal_login) && (
              <div>
                <label htmlFor="mem-email-opt" className="block text-xs font-semibold text-gunmetal mb-1.5">
                  Email Address <span className="text-gray-500 font-normal">(Optional)</span>
                </label>
                <input
                  id="mem-email-opt"
                  type="email"
                  value={form.email}
                  onChange={(e) => setField('email', e.target.value)}
                  placeholder="member@example.com"
                  className={`w-full px-3.5 py-2.5 text-sm border rounded-lg outline-none ${
                    errors.email ? 'border-red-400' : 'border-gray-300 focus:border-royal'
                  }`}
                />
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
              </div>
            )}
          </div>

          {mode === 'create' && (
            <>
              {/* Optional Portal Login Toggle */}
              <div className="p-4 rounded-xl border border-gray-200 bg-gray-50 space-y-3">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.create_portal_login}
                    onChange={(e) => setField('create_portal_login', e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-gray-300 text-royal focus:ring-royal"
                  />
                  <div>
                    <p className="text-xs font-semibold text-obsidian">
                      Also create Member Portal login account
                    </p>
                    <p className="text-[11px] text-gray-500">
                      Allows the member to sign in immediately with a pre-verified email and display their QR pass.
                    </p>
                  </div>
                </label>

                {form.create_portal_login && (
                  <div className="pt-2 space-y-3 border-t border-gray-200">
                    <div>
                      <label htmlFor="mem-portal-email" className="block text-xs font-semibold text-gunmetal mb-1.5">
                        Email Address <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="mem-portal-email"
                        type="email"
                        value={form.email}
                        onChange={(e) => setField('email', e.target.value)}
                        placeholder="member@example.com"
                        className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-lg outline-none ${
                          errors.email ? 'border-red-400' : 'border-gray-300 focus:border-royal'
                        }`}
                      />
                      {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
                    </div>

                    <PasswordInput
                      id="mem-portal-password"
                      label="Initial Password"
                      required
                      value={form.password}
                      onChange={(e) => setField('password', e.target.value)}
                      placeholder="Create initial password"
                      hint="Minimum 8 characters with 1 uppercase, 1 lowercase, and 1 special character."
                      error={errors.password}
                      autoComplete="new-password"
                    />
                  </div>
                )}
              </div>

              {/* Initial Membership Plan Selector */}
              <div>
                <label htmlFor="mem-plan" className="block text-xs font-semibold text-gunmetal mb-1.5">
                  Initial Membership Plan
                </label>
                <select
                  id="mem-plan"
                  value={form.plan_id}
                  onChange={(e) => setField('plan_id', e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-300 rounded-lg outline-none focus:border-royal"
                >
                  <option value="">Profile Only — Enroll Later</option>
                  {activePlans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name} — {plan.duration_days} {plan.duration_days === 1 ? 'Day' : 'Days'} ({formatPHP(plan.price)})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </form>
      ) : (
        /* Step 2: Mandatory Review & Confirm Screen (UD-021) */
        <div className="space-y-5">
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-obsidian flex items-start gap-2.5">
            <SvgIcon name="check-circle" size={16} className="text-royal mt-0.5" />
            <span>
              Please review all member details and the selected membership plan below before confirming activation.
            </span>
          </div>

          {/* 1. Member Identity & Contact Card */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gunmetal">
              Member Identity &amp; Contact
            </p>
            <div className="pt-2 border-t border-gray-100 space-y-2 text-xs">
              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Full Name</span>
                <span className="font-bold text-obsidian text-right">
                  {formatFullName(form)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-gray-500">First / Middle / Last</span>
                <span className="text-obsidian text-right">
                  {form.first_name.trim()} / {form.middle_name.trim() || '—'} / {form.last_name.trim()}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Mobile Phone</span>
                <span className="font-mono-num font-semibold text-obsidian">{form.phone.trim()}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Gender</span>
                <span className="text-obsidian">{selectedGenderLabel}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Birth Date</span>
                <span className="font-mono-num text-obsidian">
                  {form.birth_date ? formatShortDate(form.birth_date) : 'Not provided'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Member Portal Login</span>
                <span className="font-semibold text-obsidian text-right">
                  {form.create_portal_login
                    ? `Verified Login (${form.email.trim().toLowerCase()})`
                    : 'Walk-In Profile Only'}
                </span>
              </div>
            </div>
          </div>

          {/* 2. Selected Plan & Validity Activation Card */}
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gunmetal">
              Selected Plan &amp; Validity Activation
            </p>
            {selectedPlan && planPreview ? (
              <div className="pt-2 border-t border-gray-200 space-y-2 text-xs">
                <div className="flex justify-between gap-4">
                  <span className="text-gray-500">Membership Plan</span>
                  <span className="font-bold text-obsidian">{selectedPlan.name}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-gray-500">Duration</span>
                  <span className="font-mono-num font-semibold text-obsidian">
                    {selectedPlan.duration_days} {selectedPlan.duration_days === 1 ? 'Day' : 'Days'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-gray-500">Validity Period</span>
                  <span className="font-mono-num font-semibold text-emerald-700">
                    {formatShortDate(planPreview.validity.startDate)} →{' '}
                    {formatShortDate(planPreview.validity.endDate)}
                  </span>
                </div>
                <div className="pt-2 mt-2 border-t border-gray-200 space-y-1.5">
                  <div className="flex justify-between text-gray-600">
                    <span>Vatable Sales (Net of VAT)</span>
                    <span className="font-mono-num">{formatPHP(planPreview.vat.netSales)}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>12% Output VAT</span>
                    <span className="font-mono-num">{formatPHP(planPreview.vat.vatAmount)}</span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-gray-200 font-bold text-obsidian">
                    <span>Total Plan Price (VAT-Inclusive)</span>
                    <span className="font-mono-num text-sm text-royal">
                      {formatPHP(planPreview.vat.grossPrice)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="pt-2 border-t border-gray-200 text-xs text-gray-600">
                Profile Only — No initial membership plan will be activated right now. You can enroll this member anytime from the Members table.
              </p>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
}
