import React, { useEffect, useMemo, useState } from 'react';
import Drawer from '../common/Drawer';
import PasswordInput from '../common/PasswordInput';
import {
  isValidEmail,
  isValidPasswordPolicy,
  PASSWORD_POLICY_MESSAGE,
  validateStructuredName,
} from '../../utils/validators';
import { staffService } from '../../services/staff.service';
import { useToast } from '../../context/ToastContext';

const INITIAL_FORM = {
  first_name: '',
  middle_name: '',
  last_name: '',
  email: '',
  role_code: 'STAFF',
  password: '',
};

export default function StaffDrawer({
  open,
  mode = 'create',
  account = null,
  availableRoles = [],
  onClose,
  onSuccess,
}) {
  const { showToast } = useToast();
  const [form, setForm] = useState(INITIAL_FORM);
  const [baseline, setBaseline] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const defaultRole = availableRoles[0]?.code || 'STAFF';
    const next =
      mode === 'edit' && account
        ? {
            first_name: account.first_name || '',
            middle_name: account.middle_name || '',
            last_name: account.last_name || '',
            email: account.email || '',
            role_code: account.role_code || defaultRole,
            password: '',
          }
        : { ...INITIAL_FORM, role_code: defaultRole };
    setForm(next);
    setBaseline(next);
    setErrors({});
  }, [open, mode, account, availableRoles]);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(baseline),
    [form, baseline]
  );

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = validateStructuredName(form);

    if (!isValidEmail(form.email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!form.role_code) {
      nextErrors.role_code = 'Please select a role.';
    }
    if (mode === 'create' && !isValidPasswordPolicy(form.password)) {
      nextErrors.password = PASSWORD_POLICY_MESSAGE;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      if (mode === 'create') {
        await staffService.create({
          first_name: form.first_name.trim(),
          middle_name: form.middle_name.trim(),
          last_name: form.last_name.trim(),
          email: form.email.trim().toLowerCase(),
          role_code: form.role_code,
          password: form.password,
        });
        showToast('success', 'Team account created successfully.');
      } else {
        await staffService.update(account.id, {
          first_name: form.first_name.trim(),
          middle_name: form.middle_name.trim(),
          last_name: form.last_name.trim(),
          email: form.email.trim().toLowerCase(),
          role_code: form.role_code,
        });
        showToast('success', 'Team account updated successfully.');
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
    <Drawer
      open={open}
      title={mode === 'create' ? 'Add Team Account' : 'Edit Team Account'}
      subtitle={
        mode === 'create'
          ? 'Create a new backoffice account with role-based permissions.'
          : 'Update account details and role assignment.'
      }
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
            form="staff-drawer-form"
            disabled={submitting}
            className="px-5 py-2 text-xs font-semibold rounded-lg text-white btn-tactile-royal disabled:opacity-60"
          >
            {submitting ? 'Saving...' : mode === 'create' ? 'Create Account' : 'Save Changes'}
          </button>
        </>
      )}
    >
      <form id="staff-drawer-form" onSubmit={handleSubmit} className="space-y-4">
        {errors.form && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {errors.form}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="staff-first-name" className="block text-xs font-semibold text-gunmetal mb-1.5">
              First Name <span className="text-red-500">*</span>
            </label>
            <input
              id="staff-first-name"
              type="text"
              value={form.first_name}
              onChange={(e) => setField('first_name', e.target.value)}
              placeholder="e.g. Marco"
              className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-lg outline-none ${
                errors.first_name
                  ? 'border-red-400 focus:border-red-500'
                  : 'border-gray-300 focus:border-royal focus:ring-2 focus:ring-royal/15'
              }`}
            />
            {errors.first_name && <p className="mt-1 text-xs text-red-600">{errors.first_name}</p>}
          </div>

          <div>
            <label htmlFor="staff-middle-name" className="block text-xs font-semibold text-gunmetal mb-1.5">
              Middle Name <span className="text-gray-500 font-normal">(Optional)</span>
            </label>
            <input
              id="staff-middle-name"
              type="text"
              value={form.middle_name}
              onChange={(e) => setField('middle_name', e.target.value)}
              placeholder="e.g. Reyes"
              className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-lg outline-none ${
                errors.middle_name
                  ? 'border-red-400 focus:border-red-500'
                  : 'border-gray-300 focus:border-royal focus:ring-2 focus:ring-royal/15'
              }`}
            />
            {errors.middle_name && <p className="mt-1 text-xs text-red-600">{errors.middle_name}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="staff-last-name" className="block text-xs font-semibold text-gunmetal mb-1.5">
            Last Name <span className="text-red-500">*</span>
          </label>
          <input
            id="staff-last-name"
            type="text"
            value={form.last_name}
            onChange={(e) => setField('last_name', e.target.value)}
            placeholder="e.g. Bautista"
            className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-lg outline-none ${
              errors.last_name
                ? 'border-red-400 focus:border-red-500'
                : 'border-gray-300 focus:border-royal focus:ring-2 focus:ring-royal/15'
            }`}
          />
          {errors.last_name && <p className="mt-1 text-xs text-red-600">{errors.last_name}</p>}
        </div>

        <div>
          <label htmlFor="staff-email" className="block text-xs font-semibold text-gunmetal mb-1.5">
            Email Address <span className="text-red-500">*</span>
          </label>
          <input
            id="staff-email"
            type="email"
            value={form.email}
            onChange={(e) => setField('email', e.target.value)}
            placeholder="name@madmaxgym.com"
            className={`w-full px-3.5 py-2.5 text-sm bg-white border rounded-lg outline-none ${
              errors.email
                ? 'border-red-400 focus:border-red-500'
                : 'border-gray-300 focus:border-royal focus:ring-2 focus:ring-royal/15'
            }`}
          />
          {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="staff-role" className="block text-xs font-semibold text-gunmetal mb-1.5">
            Role <span className="text-red-500">*</span>
          </label>
          <select
            id="staff-role"
            value={form.role_code}
            onChange={(e) => setField('role_code', e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-300 rounded-lg outline-none focus:border-royal focus:ring-2 focus:ring-royal/15"
          >
            {availableRoles.map((role) => (
              <option key={role.code} value={role.code}>
                {role.description}
              </option>
            ))}
          </select>
          {errors.role_code && <p className="mt-1 text-xs text-red-600">{errors.role_code}</p>}
        </div>

        {mode === 'create' && (
          <PasswordInput
            id="staff-initial-password"
            label="Initial Password"
            required
            value={form.password}
            onChange={(e) => setField('password', e.target.value)}
            placeholder="Create initial password"
            hint="Minimum 8 characters with 1 uppercase, 1 lowercase, and 1 special character."
            error={errors.password}
            autoComplete="new-password"
          />
        )}
      </form>
    </Drawer>
  );
}
