import React, { useEffect, useState } from 'react';
import PasswordInput from '../components/common/PasswordInput';
import OtpCodeInput from '../components/common/OtpCodeInput';
import SvgIcon from '../components/common/SvgIcon';
import { authService } from '../services/auth.service';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  isValidEmail,
  isValidPasswordPolicy,
  isValidPhPhone,
  PASSWORD_POLICY_MESSAGE,
  validateStructuredName,
} from '../utils/validators';

export default function PublicRegisterPage({ initialEmail = '', onNavigateAuth }) {
  const { establishSession } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState(initialEmail ? 2 : 1);
  const [form, setForm] = useState({
    first_name: '',
    middle_name: '',
    last_name: '',
    email: initialEmail || '',
    phone: '',
    gender_code: 'PREFER_NOT_TO_SAY',
    birth_date: '',
    password: '',
    confirm_password: '',
  });
  const [otpCode, setOtpCode] = useState('');
  const [devOtpPreview, setDevOtpPreview] = useState('');
  const [expirySeconds, setExpirySeconds] = useState(600);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (step !== 2) return;
    const timer = setInterval(() => {
      setExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step]);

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

  const handleStep1Submit = async (e) => {
    e.preventDefault();
    const nextErrors = validateStructuredName(form);

    if (!isValidEmail(form.email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!isValidPhPhone(form.phone)) {
      nextErrors.phone = 'Enter a valid PH mobile number (e.g. 09171234567 or +639171234567).';
    }
    if (!isValidPasswordPolicy(form.password)) {
      nextErrors.password = PASSWORD_POLICY_MESSAGE;
    }
    if (form.password !== form.confirm_password) {
      nextErrors.confirm_password = 'Passwords do not match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const res = await authService.register({
        first_name: form.first_name.trim(),
        middle_name: form.middle_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        gender_code: form.gender_code,
        birth_date: form.birth_date || null,
        password: form.password,
        confirm_password: form.confirm_password,
      });
      setDevOtpPreview(res.data?.dev_otp_preview || '');
      setExpirySeconds(600);
      setResendCooldown(60);
      setOtpCode('');
      setStep(2);
      showToast('success', 'We sent a 6-digit verification code to your email.');
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otpCode.length !== 6) {
      setErrors({ otp: 'Please enter the complete 6-digit verification code.' });
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const res = await authService.verifyRegistrationOtp({
        email: form.email.trim().toLowerCase(),
        otp_code: otpCode,
      });
      establishSession(res.data.token, res.data.user);
      showToast('success', 'Email verified! Welcome to Mad Max Gym.');
    } catch (err) {
      setErrors({ otp: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setSubmitting(true);
    setErrors({});
    try {
      const res = await authService.resendRegistrationOtp({
        email: form.email.trim().toLowerCase(),
      });
      setDevOtpPreview(res.data?.dev_otp_preview || '');
      setExpirySeconds(600);
      setResendCooldown(60);
      setOtpCode('');
      showToast('info', 'A new 6-digit verification code has been sent.');
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const minutes = String(Math.floor(expirySeconds / 60)).padStart(2, '0');
  const seconds = String(expirySeconds % 60).padStart(2, '0');

  return (
    <div className="min-h-screen bg-silver flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
        <div className="bg-obsidian px-8 py-5 flex items-center justify-between">
          <img
            src="/assets/mad-max-logo-dark.svg"
            alt="Mad Max Gym"
            className="h-10 w-auto object-contain"
          />
          <span className="text-xs font-semibold text-blue-300 bg-royal/20 border border-royal/40 px-2.5 py-1 rounded-full">
            Step {step} of 2
          </span>
        </div>

        <div className="p-8">
          {step === 1 ? (
            <>
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-obsidian">Create Member Account</h1>
                <p className="text-sm text-gray-500 mt-1">
                  Sign up to get your personal QR Gym Pass and track your membership.
                </p>
              </div>

              {errors.form && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {errors.form}
                </div>
              )}

              <form onSubmit={handleStep1Submit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-first" className="block text-xs font-semibold text-gunmetal mb-1.5">
                      First Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="reg-first"
                      type="text"
                      value={form.first_name}
                      onChange={(e) => setField('first_name', e.target.value)}
                      placeholder="e.g. Carlos"
                      className={`w-full px-3.5 py-2.5 text-sm border rounded-lg outline-none ${
                        errors.first_name ? 'border-red-400' : 'border-gray-300 focus:border-royal'
                      }`}
                    />
                    {errors.first_name && <p className="mt-1 text-xs text-red-600">{errors.first_name}</p>}
                  </div>

                  <div>
                    <label htmlFor="reg-middle" className="block text-xs font-semibold text-gunmetal mb-1.5">
                      Middle Name <span className="text-gray-500 font-normal">(Optional)</span>
                    </label>
                    <input
                      id="reg-middle"
                      type="text"
                      value={form.middle_name}
                      onChange={(e) => setField('middle_name', e.target.value)}
                      placeholder="e.g. Cruz"
                      className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg outline-none focus:border-royal"
                    />
                    {errors.middle_name && <p className="mt-1 text-xs text-red-600">{errors.middle_name}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-last" className="block text-xs font-semibold text-gunmetal mb-1.5">
                    Last Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="reg-last"
                    type="text"
                    value={form.last_name}
                    onChange={(e) => setField('last_name', e.target.value)}
                    placeholder="e.g. Mendoza"
                    className={`w-full px-3.5 py-2.5 text-sm border rounded-lg outline-none ${
                      errors.last_name ? 'border-red-400' : 'border-gray-300 focus:border-royal'
                    }`}
                  />
                  {errors.last_name && <p className="mt-1 text-xs text-red-600">{errors.last_name}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-semibold text-gunmetal mb-1.5">
                      Email Address <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => setField('email', e.target.value)}
                      placeholder="carlos@example.com"
                      className={`w-full px-3.5 py-2.5 text-sm border rounded-lg outline-none ${
                        errors.email ? 'border-red-400' : 'border-gray-300 focus:border-royal'
                      }`}
                    />
                    {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
                  </div>

                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-semibold text-gunmetal mb-1.5">
                      Mobile Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="reg-phone"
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
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-gender" className="block text-xs font-semibold text-gunmetal mb-1.5">
                      Gender <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="reg-gender"
                      value={form.gender_code}
                      onChange={(e) => setField('gender_code', e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-300 rounded-lg outline-none focus:border-royal"
                    >
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                      <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="reg-birth" className="block text-xs font-semibold text-gunmetal mb-1.5">
                      Birth Date <span className="text-gray-500 font-normal">(Optional)</span>
                    </label>
                    <input
                      id="reg-birth"
                      type="date"
                      value={form.birth_date}
                      onChange={(e) => setField('birth_date', e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-300 rounded-lg outline-none focus:border-royal"
                    />
                  </div>
                </div>

                <PasswordInput
                  id="reg-password"
                  label="Password"
                  required
                  value={form.password}
                  onChange={(e) => setField('password', e.target.value)}
                  placeholder="Create a strong password"
                  hint="Minimum 8 characters with 1 uppercase, 1 lowercase, and 1 special character."
                  error={errors.password}
                  autoComplete="new-password"
                />

                <PasswordInput
                  id="reg-confirm-password"
                  label="Confirm Password"
                  required
                  value={form.confirm_password}
                  onChange={(e) => setField('confirm_password', e.target.value)}
                  placeholder="Re-enter your password"
                  error={errors.confirm_password}
                  autoComplete="new-password"
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white btn-tactile-royal disabled:opacity-60"
                >
                  {submitting ? 'Sending Verification Code...' : 'Continue to Email Verification'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="text-center mb-6">
                <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-royal/10 text-royal flex items-center justify-center">
                  <SvgIcon name="mail" size={22} />
                </div>
                <h1 className="text-2xl font-bold text-obsidian">Verify Your Email</h1>
                <p className="text-sm text-gray-500 mt-1">
                  Enter the 6-digit code sent to{' '}
                  <span className="font-semibold text-obsidian">{form.email}</span>
                </p>
              </div>

              {devOtpPreview && (
                <div className="mb-5 p-3.5 rounded-xl border-2 border-dashed border-royal/40 bg-blue-50/70 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-gunmetal mb-1">
                    Development Preview Code (SMTP Not Configured)
                  </p>
                  <p className="text-2xl font-bold font-mono-num tracking-[0.35em] text-royal">
                    {devOtpPreview}
                  </p>
                </div>
              )}

              {errors.form && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {errors.form}
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="space-y-6">
                <OtpCodeInput
                  value={otpCode}
                  onChange={setOtpCode}
                  disabled={submitting}
                  error={errors.otp}
                />

                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>
                    Code expires in{' '}
                    <strong className="font-mono-num text-obsidian">
                      {minutes}:{seconds}
                    </strong>
                  </span>
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || submitting}
                    onClick={handleResend}
                    className="font-semibold text-royal hover:text-royal-dark disabled:text-gray-400"
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting || otpCode.length !== 6}
                  className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white btn-tactile-royal disabled:opacity-60"
                >
                  {submitting ? 'Verifying...' : 'Verify & Open Member Portal'}
                </button>
              </form>
            </>
          )}

          <div className="mt-6 pt-5 border-t border-gray-200 text-center">
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gunmetal hover:text-obsidian"
            >
              <SvgIcon name="arrow-left" size={14} />
              <span>Back to Sign In</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
