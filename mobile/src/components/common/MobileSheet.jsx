import React, { useRef, useState } from 'react';
import { IonContent, IonHeader, IonModal, IonToolbar } from '@ionic/react';
import SvgIcon from './SvgIcon';
import DirtyGuardModal from '../modals/DirtyGuardModal';

export default function MobileSheet({
  open,
  title,
  subtitle,
  isDirty = false,
  onClose,
  footer,
  children,
}) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const allowBypassRef = useRef(false);

  const requestClose = () => {
    if (isDirty && !allowBypassRef.current) {
      setConfirmDiscard(true);
      return;
    }
    allowBypassRef.current = false;
    if (onClose) onClose();
  };

  const canDismiss = async () => {
    if (!isDirty || allowBypassRef.current) {
      return true;
    }
    setConfirmDiscard(true);
    return false;
  };

  return (
    <>
      <IonModal
        isOpen={open}
        canDismiss={canDismiss}
        onDidDismiss={() => {
          allowBypassRef.current = false;
          if (open && onClose) onClose();
        }}
      >
        <IonHeader>
          <IonToolbar className="bg-obsidian text-white">
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-white truncate">{title}</h2>
                {subtitle && <p className="text-[11px] text-gray-300 truncate">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={requestClose}
                aria-label="Close sheet"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-gray-300 hover:text-white"
              >
                <SvgIcon name="close" size={20} />
              </button>
            </div>
          </IonToolbar>
        </IonHeader>

        <IonContent className="bg-silver">
          <div className="p-4 pb-24">{children}</div>
        </IonContent>

        {footer && (
          <div className="px-4 py-3 border-t border-gray-200 bg-white flex items-center justify-end gap-2 shrink-0">
            {typeof footer === 'function' ? footer({ requestClose }) : footer}
          </div>
        )}
      </IonModal>

      <DirtyGuardModal
        open={confirmDiscard}
        onKeepEditing={() => setConfirmDiscard(false)}
        onDiscard={() => {
          setConfirmDiscard(false);
          allowBypassRef.current = true;
          if (onClose) onClose();
        }}
      />
    </>
  );
}
