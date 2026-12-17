import React, { useEffect, useState } from 'react';
import { IonContent, IonPage } from '@ionic/react';
import PasswordInput from '../../components/common/PasswordInput';
import OtpCodeInput from '../../components/common/OtpCodeInput';
import SvgIcon from '../../components/common/SvgIcon';
import { authService } from '../../services/auth.service';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  isValidEmail,
  isValidPasswordPolicy,
  isValidPhPhone,
  PASSWORD_POLICY_MESSAGE,
  validateStructuredName,
} from '../../utils/validators';

const DEMO_USERS = [
  { label: 'Administrator', email: 'admin@madmaxgym.com', pass: 'Admin@2026!' },
  { label: 'Gym Owner', email: 'owner@madmaxgym.com', pass: 'Owner@2026!' },
  { label: 'Front Desk Staff', email: 'staff@madmaxgym.com', pass: 'Staff@2026!' },
  { label: 'Gym Member', email: 'member@madmaxgym.com', pass: 'Member@2026!' },
];

export function MobileLoginPage({ onNavigateAuth }) {
  const { establishSession } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidEmail(email) || !password) {
      setError('Please enter a valid email address and password.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await authService.login({ email: email.trim().toLowerCase(), password });
      establishSession(res.data.token, res.data.user);
      showToast('success', `Welcome back, ${res.data.user.first_name}.`);
    } catch (err) {
      if (err.data?.requires_otp_verification) {
        onNavigateAuth('register', { pendingEmail: err.data.email || email.trim().toLowerCase() });
        return;
      }
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <IonPage>
      <IonContent>
        <div className="min-h-full bg-silver p-4 flex flex-col justify-center max-w-md mx-auto">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-lg overflow-hidden">
            <div className="bg-obsidian p-6 text-white">
              <img
                src="/assets/mad-max-logo-dark.svg"
                alt="Mad Max Gym"
                className="h-10 w-auto object-contain mb-4"
              />
              <h1 className="text-lg font-bold">Mobile Sign In</h1>
              <p className="text-xs text-gray-300 mt-1">
                Sign in with your Mad Max Gym account across all 4 roles.
              </p>
            </div>

            <div className="p-6 space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="ml-email" className="block text-xs font-semibold text-gunmetal mb-1">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="ml-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@madmaxgym.com"
                    className="w-full min-h-[48px] px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg"
                  />
                </div>

                <PasswordInput
                  id="ml-pass"
                  label="Password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />

                <div className="text-right">
                  <button
                    type="button"
                    onClick={() => onNavigateAuth('forgot-password')}
                    className="text-xs font-semibold text-royal py-1"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-lg text-sm font-semibold text-white btn-tactile-royal disabled:opacity-60"
                >
                  {submitting ? 'Signing In...' : 'Sign In'}
                </button>
              </form>

              <div className="pt-4 border-t border-gray-200">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2">
                  Quick Demo Accounts
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_USERS.map((u) => (
                    <button
                      key={u.email}
                      type="button"
                      onClick={() => {
                        setEmail(u.email);
                        setPassword(u.pass);
                        setError('');
                      }}
                      className="min-h-[44px] px-2.5 py-2 rounded-lg text-xs font-semibold border border-gray-200 bg-gray-50 text-obsidian hover:bg-gray-100"
                    >
                      {u.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 text-center">
                <button
                  type="button"
                  onClick={() => onNavigateAuth('register')}
                  className="text-xs font-semibold text-royal py-1"
                >
                  New to Mad Max Gym? Create a Member Account
                </button>
              </div>
            </div>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
}

export function MobileRegisterPage({ initialEmail = '', onNavigateAuth }) {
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
    password: '',
    confirm_password: '',
  });
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState('');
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

  const handleStep1 = async (e) => {
    e.preventDefault();
    const next = validateStructuredName(form);
    if (!isValidEmail(form.email)) next.email = 'Please enter a valid email address.';
    if (!isValidPhPhone(form.phone)) next.phone = 'Enter a valid 11-digit PH mobile number.';
    if (!isValidPasswordPolicy(form.password)) next.password = PASSWORD_POLICY_MESSAGE;
    if (form.password !== form.confirm_password) next.confirm_password = 'Passwords do not match.';
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    setSubmitting(true);
    setErrors({});
    try {
      const res = await authService.register({
        ...form,
        email: form.email.trim().toLowerCase(),
      });
      setDevOtp(res.data?.dev_otp_preview || '');
      setExpirySeconds(600);
      setResendCooldown(60);
      setStep(2);
      showToast('success', '6-digit verification code sent to your email.');
    } catch (err) {
      setErrors({ form: err.message });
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
      setDevOtp(res.data?.dev_otp_preview || '');
      setExpirySeconds(600);
      setResendCooldown(60);
      setOtp('');
      showToast('info', 'A new 6-digit verification code has been sent.');
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) return;
    setSubmitting(true);
    setErrors({});
    try {
      const res = await authService.verifyRegistrationOtp({
        email: form.email.trim().toLowerCase(),
        otp_code: otp,
      });
      establishSession(res.data.token, res.data.user);
      showToast('success', 'Email verified! Welcome to Mad Max Gym.');
    } catch (err) {
      setErrors({ otp: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <IonPage>
      <IonContent>
        <div className="min-h-full bg-silver p-4 max-w-md mx-auto">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-lg overflow-hidden">
            <div className="bg-obsidian p-5 text-white flex items-center justify-between">
              <img src="/assets/mad-max-logo-dark.svg" alt="Mad Max Gym" className="h-8 w-auto" />
              <span className="text-xs font-semibold text-blue-300">Step {step} of 2</span>
            </div>

            <div className="p-5 space-y-4">
              {errors.form && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {errors.form}
                </div>
              )}

              {step === 1 ? (
                <form onSubmit={handleStep1} className="space-y-3.5">
                  <h1 className="text-lg font-bold text-obsidian">Create Member Account</h1>
                  <input
                    type="text"
                    placeholder="First Name *"
                    value={form.first_name}
                    onChange={(e) => setForm((p) => ({ ...p, first_name: e.target.value }))}
                    className="w-full min-h-[48px] px-3.5 text-sm border border-gray-300 rounded-lg"
                  />
                  {errors.first_name && <p className="text-xs text-red-600">{errors.first_name}</p>}
                  <input
                    type="text"
                    placeholder="Middle Name (Optional)"
                    value={form.middle_name}
                    onChange={(e) => setForm((p) => ({ ...p, middle_name: e.target.value }))}
                    className="w-full min-h-[48px] px-3.5 text-sm border border-gray-300 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Last Name *"
                    value={form.last_name}
                    onChange={(e) => setForm((p) => ({ ...p, last_name: e.target.value }))}
                    className="w-full min-h-[48px] px-3.5 text-sm border border-gray-300 rounded-lg"
                  />
                  {errors.last_name && <p className="text-xs text-red-600">{errors.last_name}</p>}
                  <input
                    type="email"
                    placeholder="Email Address *"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    className="w-full min-h-[48px] px-3.5 text-sm border border-gray-300 rounded-lg"
                  />
                  {errors.email && <p className="text-xs text-red-600">{errors.email}</p>}
                  <input
                    type="tel"
                    placeholder="Mobile Number * (09171234567)"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full min-h-[48px] px-3.5 text-sm border border-gray-300 rounded-lg"
                  />
                  {errors.phone && <p className="text-xs text-red-600">{errors.phone}</p>}
                  <select
                    value={form.gender_code}
                    onChange={(e) => setForm((p) => ({ ...p, gender_code: e.target.value }))}
                    className="w-full min-h-[48px] px-3.5 text-sm bg-white border border-gray-300 rounded-lg"
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="NON_BINARY">Non-Binary</option>
                    <option value="PREFER_NOT_TO_SAY">Prefer Not to Say</option>
                  </select>
                  <PasswordInput
                    id="mr-pass"
                    label="Password"
                    required
                    value={form.password}
                    onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                    error={errors.password}
                    autoComplete="new-password"
                  />
                  <PasswordInput
                    id="mr-conf"
                    label="Confirm Password"
                    required
                    value={form.confirm_password}
                    onChange={(e) => setForm((p) => ({ ...p, confirm_password: e.target.value }))}
                    error={errors.confirm_password}
                    autoComplete="new-password"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] rounded-lg text-sm font-semibold text-white btn-tactile-royal"
                  >
                    {submitting ? 'Sending Code...' : 'Continue to Email OTP'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerify} className="space-y-5 text-center">
                  <h1 className="text-lg font-bold text-obsidian">Verify Your Email</h1>
                  <p className="text-xs text-gray-500">
                    Enter the 6-digit code sent to <strong>{form.email}</strong>
                  </p>
                  {devOtp && (
                    <div className="p-3 rounded-xl border-2 border-dashed border-royal/40 bg-blue-50">
                      <p className="text-[10px] font-semibold uppercase text-gunmetal">
                        Dev Preview Code
                      </p>
                      <p className="text-xl font-bold font-mono-num tracking-[0.3em] text-royal">
                        {devOtp}
                      </p>
                    </div>
                  )}
                  <OtpCodeInput value={otp} onChange={setOtp} error={errors.otp} />
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>
                      Expires in{' '}
                      <strong className="font-mono-num text-obsidian">
                        {String(Math.floor(expirySeconds / 60)).padStart(2, '0')}:
                        {String(expirySeconds % 60).padStart(2, '0')}
                      </strong>
                    </span>
                    <button
                      type="button"
                      disabled={resendCooldown > 0 || submitting}
                      onClick={handleResend}
                      className="font-semibold text-royal disabled:text-gray-400"
                    >
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || otp.length !== 6}
                    className="w-full min-h-[48px] rounded-lg text-sm font-semibold text-white btn-tactile-royal disabled:opacity-60"
                  >
                    {submitting ? 'Verifying...' : 'Verify & Open Member Portal'}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => onNavigateAuth('login')}
                className="w-full py-2 text-xs font-semibold text-gunmetal inline-flex items-center justify-center gap-1"
              >
                <SvgIcon name="arrow-left" size={14} />
                <span>Back to Sign In</span>
              </button>
            </div>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
}

export function MobileForgotPasswordPage({ onNavigateAuth }) {
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleRequest = async (e) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await authService.forgotPassword({ email: email.trim().toLowerCase() });
      setDevOtp(res.data?.dev_otp_preview || '');
      setResendCooldown(60);
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    if (!isValidPasswordPolicy(newPassword)) {
      setError(PASSWORD_POLICY_MESSAGE);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await authService.resetPassword({
        email: email.trim().toLowerCase(),
        otp_code: otp,
        new_password: newPassword,
      });
      showToast('success', 'Password reset! You can now sign in.');
      onNavigateAuth('login');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <IonPage>
      <IonContent>
        <div className="min-h-full bg-silver p-4 flex flex-col justify-center max-w-md mx-auto">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-lg overflow-hidden">
            <div className="bg-obsidian p-5 text-white flex items-center justify-between">
              <img src="/assets/mad-max-logo-dark.svg" alt="Mad Max Gym" className="h-8 w-auto" />
              <span className="text-xs font-semibold text-blue-300">Step {step} of 2</span>
            </div>

            <div className="p-6 space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              {step === 1 ? (
                <form onSubmit={handleRequest} className="space-y-4">
                  <h1 className="text-lg font-bold text-obsidian">Reset Your Password</h1>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@madmaxgym.com"
                    className="w-full min-h-[48px] px-3.5 text-sm border border-gray-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] rounded-lg text-sm font-semibold text-white btn-tactile-royal"
                  >
                    {submitting ? 'Sending...' : 'Send 6-Digit Reset Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleReset} className="space-y-4">
                  <h1 className="text-lg font-bold text-obsidian">Enter Code &amp; New Password</h1>
                  {devOtp && (
                    <div className="p-3 rounded-xl border-2 border-dashed border-royal/40 bg-blue-50 text-center">
                      <p className="text-lg font-bold font-mono-num tracking-[0.3em] text-royal">
                        {devOtp}
                      </p>
                    </div>
                  )}
                  <OtpCodeInput value={otp} onChange={setOtp} />
                  <div className="flex justify-end text-xs">
                    <button
                      type="button"
                      disabled={resendCooldown > 0 || submitting}
                      onClick={handleRequest}
                      className="font-semibold text-royal disabled:text-gray-400"
                    >
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                    </button>
                  </div>
                  <PasswordInput
                    id="mfp-new"
                    label="New Password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                  <button
                    type="submit"
                    disabled={submitting || otp.length !== 6}
                    className="w-full min-h-[48px] rounded-lg text-sm font-semibold text-white btn-tactile-royal disabled:opacity-60"
                  >
                    {submitting ? 'Saving...' : 'Save New Password'}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => onNavigateAuth('login')}
                className="w-full py-2 text-xs font-semibold text-gunmetal inline-flex items-center justify-center gap-1"
              >
                <SvgIcon name="arrow-left" size={14} />
                <span>Back to Sign In</span>
              </button>
            </div>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
}
