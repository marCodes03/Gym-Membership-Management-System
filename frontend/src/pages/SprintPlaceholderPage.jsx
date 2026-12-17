import React from 'react';
import SvgIcon from '../components/common/SvgIcon';

export default function SprintPlaceholderPage({ title, sprintLabel, description, icon = 'dashboard' }) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center max-w-2xl mx-auto mt-6">
      <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-royal/10 text-royal flex items-center justify-center">
        <SvgIcon name={icon} size={22} />
      </div>
      <span className="inline-block px-3 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-royal mb-3">
        Scheduled for {sprintLabel}
      </span>
      <h2 className="text-xl font-bold text-obsidian">{title}</h2>
      <p className="text-sm text-gray-500 mt-2">{description}</p>
    </div>
  );
}
