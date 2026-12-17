import React, { useEffect, useState } from 'react';
import PasswordInput from '../components/common/PasswordInput';
import OtpCodeInput from '../components/common/OtpCodeInput';
import SvgIcon from '../components/common/SvgIcon';
import { authService } from '../services/auth.service';
import { useToast } from '../context/ToastContext';
import {
  isValidEmail,
  isValidPasswordPolicy,
  PASSWORD_POLICY_MESSAGE,
} from '../utils/validators';

export default function ForgotPasswordPage({ onNavigateAuth }) {
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [devOtpPreview, setDevOtpPreview] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setErrors({ email: 'Please enter a valid email address.' });
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const res = await authService.forgotPassword({ email: email.trim().toLowerCase() });
      setDevOtpPreview(res.data?.dev_otp_preview || '');
      setResendCooldown(60);
      setStep(2);
      showToast('info', 'If an account matches this email, a 6-digit reset code has been sent.');
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOtpContinue = (e) => {
    e.preventDefault();
    if (otpCode.length !== 6) {
      setErrors({ otp: 'Please enter the complete 6-digit verification code.' });
      return;
    }
    setErrors({});
    setStep(3);
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!isValidPasswordPolicy(newPassword)) {
      nextErrors.new_password = PASSWORD_POLICY_MESSAGE;
    }
    if (newPassword !== confirmPassword) {
      nextErrors.confirm_password = 'Passwords do not match.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      await authService.resetPassword({
        email: email.trim().toLowerCase(),
        otp_code: otpCode,
        new_password: newPassword,
      });
      showToast('success', 'Your password has been reset. You can now sign in.');
      onNavigateAuth('login');
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-silver flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
        <div className="bg-obsidian px-8 py-5 flex items-center justify-between">
          <img
            src="/assets/mad-max-logo-dark.svg"
            alt="Mad Max Gym"
            className="h-10 w-auto object-contain"
          />
          <span className="text-xs font-semibold text-blue-300 bg-royal/20 border border-royal/40 px-2.5 py-1 rounded-full">
            Step {step} of 3
          </span>
        </div>

        <div className="p-8">
          {step === 1 && (
            <form onSubmit={handleRequestOtp} className="space-y-5">
              <div>
                <h1 className="text-2xl font-bold text-obsidian">Reset Your Password</h1>
                <p className="text-sm text-gray-500 mt-1">
                  Enter the email address associated with your account and we will send you a 6-digit verification code.
                </p>
              </div>

              {errors.form && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {errors.form}
                </div>
              )}

              <div>
                <label htmlFor="fp-email" className="block text-xs font-semibold text-gunmetal mb-1.5">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  id="fp-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@madmaxgym.com"
                  className={`w-full px-3.5 py-2.5 text-sm border rounded-lg outline-none ${
                    errors.email ? 'border-red-400' : 'border-gray-300 focus:border-royal'
                  }`}
                />
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white btn-tactile-royal disabled:opacity-60"
              >
                {submitting ? 'Sending Code...' : 'Send Reset Code'}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleOtpContinue} className="space-y-5">
              <div className="text-center">
                <h1 className="text-2xl font-bold text-obsidian">Enter Verification Code</h1>
                <p className="text-sm text-gray-500 mt-1">
                  Enter the 6-digit code sent to <strong className="text-obsidian">{email}</strong>
                </p>
              </div>

              {devOtpPreview && (
                <div className="p-3.5 rounded-xl border-2 border-dashed border-royal/40 bg-blue-50/70 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-gunmetal mb-1">
                    Development Preview Code (SMTP Not Configured)
                  </p>
                  <p className="text-2xl font-bold font-mono-num tracking-[0.35em] text-royal">
                    {devOtpPreview}
                  </p>
                </div>
              )}

              <OtpCodeInput value={otpCode} onChange={setOtpCode} error={errors.otp} />

              <div className="flex items-center justify-between text-xs text-gray-500">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="font-semibold text-gunmetal hover:text-obsidian"
                >
                  Change Email
                </button>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || submitting}
                  onClick={handleRequestOtp}
                  className="font-semibold text-royal hover:text-royal-dark disabled:text-gray-400"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                </button>
              </div>

              <button
                type="submit"
                disabled={otpCode.length !== 6}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white btn-tactile-royal disabled:opacity-60"
              >
                Continue to New Password
              </button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-obsidian">Set New Password</h1>
                <p className="text-sm text-gray-500 mt-1">
                  Choose a strong new password for <strong className="text-obsidian">{email}</strong>.
                </p>
              </div>

              {errors.form && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {errors.form}
                </div>
              )}

              <PasswordInput
                id="fp-new-password"
                label="New Password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                hint="Minimum 8 characters with 1 uppercase, 1 lowercase, and 1 special character."
                error={errors.new_password}
                autoComplete="new-password"
              />

              <PasswordInput
                id="fp-confirm-password"
                label="Confirm New Password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                error={errors.confirm_password}
                autoComplete="new-password"
              />

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white btn-tactile-royal disabled:opacity-60"
              >
                {submitting ? 'Resetting Password...' : 'Save New Password'}
              </button>
            </form>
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
