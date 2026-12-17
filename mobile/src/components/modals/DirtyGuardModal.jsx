import React from 'react';
import Modal from '../common/Modal';

export default function DirtyGuardModal({ open, onKeepEditing, onDiscard }) {
  return (
    <Modal
      open={open}
      title="Discard unsaved changes?"
      subtitle="You have edits that have not been saved yet."
      onClose={onKeepEditing}
      maxWidth="max-w-sm"
    >
      <p className="text-sm text-gray-600 mb-6">
        If you leave now, any information you entered in this form will be lost.
      </p>
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onKeepEditing}
          className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 text-obsidian hover:bg-gray-50"
        >
          Keep Editing
        </button>
        <button
          type="button"
          onClick={onDiscard}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700"
        >
          Discard Changes
        </button>
      </div>
    </Modal>
  );
}
