import React, { useEffect, useState } from 'react';
import SvgIcon from './SvgIcon';
import DirtyGuardModal from '../modals/DirtyGuardModal';

export default function Drawer({
  open,
  title,
  subtitle,
  isDirty = false,
  onClose,
  footer,
  children,
}) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const attemptClose = () => {
    if (isDirty) {
      setConfirmDiscard(true);
    } else if (onClose) {
      onClose();
    }
  };

  useEffect(() => {
    if (!open) {
      setConfirmDiscard(false);
      return;
    }
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        attemptClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, isDirty]);

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-obsidian/55 backdrop-blur-[2px] flex justify-end"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) attemptClose();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          className="w-full max-w-[540px] bg-white h-full shadow-2xl border-l border-gray-200 flex flex-col"
        >
          <div className="px-6 py-5 border-b border-gray-200 flex items-start justify-between gap-4 shrink-0">
            <div>
              <h2 className="text-lg font-bold text-obsidian">{title}</h2>
              {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={attemptClose}
              aria-label="Close drawer"
              className="p-1.5 rounded-lg text-gray-400 hover:text-obsidian hover:bg-gray-100"
            >
              <SvgIcon name="close" size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

          {footer && (
            <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex items-center justify-end gap-3 shrink-0">
              {typeof footer === 'function' ? footer({ requestClose: attemptClose }) : footer}
            </div>
          )}
        </div>
      </div>

      <DirtyGuardModal
        open={confirmDiscard}
        onKeepEditing={() => setConfirmDiscard(false)}
        onDiscard={() => {
          setConfirmDiscard(false);
          if (onClose) onClose();
        }}
      />
    </>
  );
}
