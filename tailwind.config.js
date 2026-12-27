/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FFF7EA',
        sand: '#F7EAD2',
        ink: '#21312E',
        teal: { DEFAULT: '#0E3B39', deep: '#082A28', soft: '#14524E' },
        amber: { DEFAULT: '#F2A93B', soft: '#FBD38D' },
        clay: '#C96F4A',
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        body: ['"Nunito Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        cozy: '0 10px 30px rgba(120, 72, 20, 0.10)',
        lift: '0 16px 40px rgba(120, 72, 20, 0.16)',
      },
    },
  },
  plugins: [],
};
