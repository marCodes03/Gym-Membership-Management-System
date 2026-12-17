import React, { useState } from 'react';
import Modal from '../common/Modal';
import { staffService } from '../../services/staff.service';
import { useToast } from '../../context/ToastContext';

export default function DeactivateAccountModal({ open, account, onClose, onSuccess }) {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!account) return null;

  const isDeactivating = account.is_active;

  const handleConfirm = async () => {
    setSubmitting(true);
    setError('');
    try {
      await staffService.toggleStatus(account.id, !account.is_active);
      showToast(
        'success',
        isDeactivating
          ? `${account.full_name} has been deactivated.`
          : `${account.full_name} has been reactivated.`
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
      title={isDeactivating ? 'Deactivate Account' : 'Reactivate Account'}
      subtitle={`${account.full_name} • ${account.role_description}`}
      onClose={onClose}
      maxWidth="max-w-sm"
    >
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      <p className="text-sm text-gray-600 mb-6">
        {isDeactivating
          ? 'This user will no longer be able to sign in until an administrator or owner reactivates the account.'
          : 'This user will regain access to the system immediately with their assigned role.'}
      </p>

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
          onClick={handleConfirm}
          disabled={submitting}
          className={`px-4 py-2 text-xs font-semibold rounded-lg text-white disabled:opacity-60 ${
            isDeactivating ? 'bg-red-600 hover:bg-red-700' : 'btn-tactile-royal'
          }`}
        >
          {submitting
            ? 'Saving...'
            : isDeactivating
            ? 'Deactivate Account'
            : 'Reactivate Account'}
        </button>
      </div>
    </Modal>
  );
}
