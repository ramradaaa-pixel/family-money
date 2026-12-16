/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        sage: { 50: '#F2F7F4', 100: '#E1ECE5', 200: '#C5DBCD', 400: '#8BAF9B', 500: '#76A088', 600: '#5E8670', 700: '#4A6B59' },
        cream: { DEFAULT: '#FFF9F0', 100: '#FFF4E4' },
        coral: { 100: '#FDE8E4', 400: '#F4A698', 500: '#EC8B7A', 600: '#D46F5E' },
        ink: { DEFAULT: '#3A3F3C', soft: '#6B716D', faint: '#9AA09C' },
      },
      fontFamily: { sans: ['"Noto Sans Thai"', 'Sarabun', 'system-ui', 'sans-serif'] },
      borderRadius: { xl2: '1.25rem' },
      boxShadow: { card: '0 2px 12px rgba(74,107,89,0.08)' },
    },
  },
  plugins: [],
};
