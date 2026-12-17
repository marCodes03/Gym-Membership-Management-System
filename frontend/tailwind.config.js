/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0B0D11',
        carbon: '#111827',
        royal: '#2563EB',
        'royal-dark': '#1D4ED8',
        'royal-light': '#DBEAFE',
        gunmetal: '#374151',
        'silver-canvas': '#F3F4F6',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Roboto Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};
