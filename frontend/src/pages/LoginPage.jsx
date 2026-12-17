import React, { useState } from 'react';
import PasswordInput from '../components/common/PasswordInput';
import SvgIcon from '../components/common/SvgIcon';
import { authService } from '../services/auth.service';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { isValidEmail } from '../utils/validators';

const DEMO_ACCOUNTS = [
  { label: 'Administrator', email: 'admin@madmaxgym.com', password: 'Admin@2026!' },
  { label: 'Gym Owner', email: 'owner@madmaxgym.com', password: 'Owner@2026!' },
  { label: 'Front Desk Staff', email: 'staff@madmaxgym.com', password: 'Staff@2026!' },
  { label: 'Gym Member', email: 'member@madmaxgym.com', password: 'Member@2026!' },
];

export default function LoginPage({ onNavigateAuth }) {
  const { establishSession } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!isValidEmail(email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Password is required.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const res = await authService.login({
        email: email.trim().toLowerCase(),
        password,
      });
      establishSession(res.data.token, res.data.user);
      showToast('success', `Welcome back, ${res.data.user.first_name}.`);
    } catch (err) {
      if (err.data?.requires_otp_verification) {
        showToast('info', 'Please complete your 6-digit email verification to continue.');
        onNavigateAuth('register', {
          pendingEmail: err.data.email || email.trim().toLowerCase(),
        });
        return;
      }
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-silver flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Brand Panel */}
        <div className="md:col-span-5 bg-obsidian text-white p-8 flex flex-col justify-between relative overflow-hidden">
          <div>
            <img
              src="/assets/mad-max-logo-dark.svg"
              alt="Mad Max Gym"
              className="h-12 w-auto object-contain mb-8"
            />
            <h1 className="text-2xl font-bold tracking-tight leading-snug">
              Membership &amp; Two-Way QR Attendance Platform
            </h1>
            <p className="mt-3 text-sm text-gray-400 leading-relaxed">
              Manage gym memberships, renewals, frozen plans, and instant QR check-ins across web and mobile.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-gray-400 mb-3">
              Quick Demo Sign-In
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((demo) => (
                <button
                  key={demo.email}
                  type="button"
                  onClick={() => {
                    setEmail(demo.email);
                    setPassword(demo.password);
                    setErrors({});
                  }}
                  className="px-2.5 py-2 rounded-lg text-left text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 transition-colors"
                >
                  {demo.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="md:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-obsidian">Sign In</h2>
            <p className="text-sm text-gray-500 mt-1">
              Enter your Mad Max Gym account credentials to continue.
            </p>
          </div>

          {errors.form && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5">
              <SvgIcon name="alert" size={16} className="text-red-500 mt-0.5" />
              <span>{errors.form}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-gunmetal mb-1.5">
                Email Address <span className="text-red-500">*</span>
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@madmaxgym.com"
                autoComplete="email"
                className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-lg outline-none transition-colors ${
                  errors.email
                    ? 'border-red-400 focus:border-red-500'
                    : 'border-gray-300 focus:border-royal focus:ring-2 focus:ring-royal/15'
                }`}
              />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
            </div>

            <PasswordInput
              id="login-password"
              label="Password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              error={errors.password}
              autoComplete="current-password"
            />

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => onNavigateAuth('forgot-password')}
                className="text-xs font-semibold text-royal hover:text-royal-dark"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white btn-tactile-royal disabled:opacity-60"
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-gray-200 text-center">
            <p className="text-xs text-gray-600">
              New to Mad Max Gym?{' '}
              <button
                type="button"
                onClick={() => onNavigateAuth('register')}
                className="font-semibold text-royal hover:text-royal-dark"
              >
                Create a Member Account
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
