import React, { useState } from 'react';
import { IonActionSheet } from '@ionic/react';
import SvgIcon from './SvgIcon';

export default function MobileKebabActionSheet({ header, items = [], label = 'Actions' }) {
  const [open, setOpen] = useState(false);

  const visibleItems = items.filter((item) => !item.hidden);
  if (visibleItems.length === 0) return null;

  const buttons = [
    ...visibleItems.map((item) => ({
      text: item.label,
      role: item.danger ? 'destructive' : undefined,
      cssClass: item.accent ? 'text-royal font-semibold' : undefined,
      handler: () => {
        if (!item.disabled && item.onClick) item.onClick();
      },
    })),
    {
      text: 'Cancel',
      role: 'cancel',
    },
  ];

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={label}
        className="min-w-[44px] min-h-[44px] -mr-2 inline-flex items-center justify-center rounded-lg text-gray-500 hover:text-obsidian hover:bg-gray-100"
      >
        <SvgIcon name="kebab" size={18} />
      </button>

      <IonActionSheet
        isOpen={open}
        onDidDismiss={() => setOpen(false)}
        header={header}
        buttons={buttons}
      />
    </>
  );
}
