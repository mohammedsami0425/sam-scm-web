/** @type {import('tailwindcss').Config} */
// Calm, desaturated palette: warm neutrals + slate ink + ONE muted teal
// accent. Class names (teal/aurora/amber) are kept for compatibility with
// existing modules; only their values changed.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#F5F5F2',
        sand: '#E2E4E0',
        ink: '#171C22',
        teal: { DEFAULT: '#22303E', deep: '#141C24', soft: '#33465A' },
        amber: { DEFAULT: '#B98A44', soft: '#D9BE8C' },
        clay: '#A96A55',
        aurora: { teal: '#2F6F6A', violet: '#5F7186', blue: '#5F7E96', pink: '#B08A8A' },
        accent: { DEFAULT: '#2F6F6A', deep: '#245954', soft: '#E3ECEA' },
      },
      fontFamily: {
        display: ['Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        cozy: '0 1px 2px rgba(23,28,34,.04), 0 8px 24px rgba(23,28,34,.05)',
        lift: '0 2px 4px rgba(23,28,34,.05), 0 18px 40px rgba(23,28,34,.10)',
        glow: '0 1px 2px rgba(23,28,34,.06), 0 10px 28px rgba(47,111,106,.18)',
      },
      backgroundImage: {
        aurora: 'linear-gradient(135deg,#2F6F6A 0%,#245954 100%)',
        'aurora-soft': 'linear-gradient(135deg,rgba(47,111,106,.07),rgba(95,113,134,.05))',
      },
    },
  },
  plugins: [],
};
