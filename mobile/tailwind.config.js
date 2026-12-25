/** LegalEYEZ v2 — NativeWind / Tailwind theme (docs/theme.md + M8 editorial restyle) */
const colors = {
  navy: '#0F2942',
  navyDeep: '#142233',
  navyTile: '#1E2B3F',
  teal: '#0E7490',
  canvas: '#F8FAFC',
  card: '#FFFFFF',
  border: '#E2E8F0',
  ink: '#0F172A',
  inkSoft: '#475569',
  slate: '#64748B',
  verified: '#15803D',
  suspicious: '#B45309',
  unsafe: '#B91C1C',
  emergency: '#991B1B',
  skyBg: '#E0F2FE',
  skyText: '#0369A1',
  cream: '#F4F1EA',
  white: '#FFFFFF',
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: ['class'],
  theme: {
    extend: {
      colors,
      fontFamily: {
        // Editorial serif display for major headings (Georgia → system serif on native)
        serif: ['Georgia', 'ui-serif', 'Spline Sans', 'Times New Roman', 'serif'],
        sans: ['ui-sans-serif', 'system-ui', 'Spline Sans', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
        xl2: '20px',
      },
      spacing: {
        cta: '52px',
        mic: '88px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(15,41,66,0.06), 0 1px 2px rgba(15,41,66,0.04)',
        soft: '0 4px 14px rgba(15,41,66,0.08)',
      },
    },
  },
  plugins: [],
};
