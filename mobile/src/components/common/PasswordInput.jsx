import React, { useState } from 'react';
import SvgIcon from './SvgIcon';

export default function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder = 'Enter password',
  error,
  hint,
  required = false,
  disabled = false,
  autoComplete = 'current-password',
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-gunmetal mb-1.5">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete={autoComplete}
          className={`w-full px-3.5 py-2.5 pr-11 text-sm bg-white border rounded-lg outline-none transition-colors ${
            error
              ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100'
              : 'border-gray-300 focus:border-royal focus:ring-2 focus:ring-royal/15'
          } disabled:bg-gray-100 disabled:text-gray-500`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-gray-500 hover:text-obsidian rounded-md focus:outline-none focus:ring-2 focus:ring-royal/30"
        >
          <SvgIcon name={visible ? 'eye-off' : 'eye'} size={17} />
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      {!error && hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}
