/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#F4F7FC',
        sand: '#DCE6F2',
        ink: '#0B1226',
        teal: { DEFAULT: '#101E42', deep: '#070E24', soft: '#1B2C5E' },
        amber: { DEFAULT: '#F5A524', soft: '#FFD08A' },
        clay: '#E4572E',
        aurora: { teal: '#14D3C5', violet: '#7C5CFF', blue: '#2D9CDB', pink: '#FF6B9D' },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        cozy: '0 12px 34px rgba(11, 18, 38, 0.08)',
        lift: '0 22px 50px rgba(11, 18, 38, 0.16)',
        glow: '0 0 0 1px rgba(20,211,197,.25), 0 18px 45px rgba(124,92,255,.22)',
      },
      backgroundImage: {
        aurora: 'linear-gradient(120deg,#14D3C5 0%,#2D9CDB 38%,#7C5CFF 72%,#F5A524 110%)',
        'aurora-soft': 'linear-gradient(135deg,rgba(20,211,197,.16),rgba(124,92,255,.14),rgba(245,165,36,.14))',
      },
    },
  },
  plugins: [],
};
