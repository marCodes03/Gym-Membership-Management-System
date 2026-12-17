import React, { useState } from 'react';
import Modal from '../common/Modal';
import { planService } from '../../services/plan.service';
import { useToast } from '../../context/ToastContext';

export default function DeactivatePlanModal({ open, plan, onClose, onSuccess }) {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!plan) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    setError('');
    try {
      await planService.toggleStatus(plan.id, false);
      showToast('success', `'${plan.name}' is now Inactive and hidden from new enrollments.`);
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
      title="Deactivate Membership Plan"
      subtitle={`${plan.name} • ${plan.duration_days} ${plan.duration_days === 1 ? 'Day' : 'Days'}`}
      onClose={onClose}
      maxWidth="max-w-md"
    >
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      <p className="text-sm text-gray-600 mb-6 leading-relaxed">
        Deactivating &lsquo;{plan.name}&rsquo; will hide it from the Member Portal and new enrollments. Current active subscribers on this plan will keep their membership until their expiration date. Do you want to proceed?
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
          className="px-4 py-2 text-xs font-semibold rounded-lg text-white bg-red-600 hover:bg-red-700 disabled:opacity-60"
        >
          {submitting ? 'Deactivating...' : 'Deactivate Plan'}
        </button>
      </div>
    </Modal>
  );
}
