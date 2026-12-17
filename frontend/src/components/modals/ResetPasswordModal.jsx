import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import PasswordInput from '../common/PasswordInput';
import { isValidPasswordPolicy, PASSWORD_POLICY_MESSAGE } from '../../utils/validators';
import { staffService } from '../../services/staff.service';
import { useToast } from '../../context/ToastContext';

export default function ResetPasswordModal({ open, account, onClose, onSuccess }) {
  const { showToast } = useToast();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setNewPassword('');
      setConfirmPassword('');
      setErrors({});
    }
  }, [open, account]);

  const handleSubmit = async (e) => {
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
      await staffService.resetPassword(account.id, { new_password: newPassword });
      showToast('success', `Password updated for ${account.full_name}.`);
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
      title="Reset Account Password"
      subtitle={account ? `Set a new password for ${account.full_name} (${account.email})` : ''}
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errors.form && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {errors.form}
          </div>
        )}

        <PasswordInput
          id="reset-new-password"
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
          id="reset-confirm-password"
          label="Confirm New Password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Re-enter new password"
          error={errors.confirm_password}
          autoComplete="new-password"
        />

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
            {submitting ? 'Updating...' : 'Save New Password'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
