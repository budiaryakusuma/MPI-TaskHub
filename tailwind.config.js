/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4fa',
          100: '#dce6f4',
          200: '#b9cde8',
          300: '#88abd8',
          400: '#5080c1',
          500: '#2d5ea6',
          600: '#1f4788',
          700: '#18386d',
          800: '#132b54',
          900: '#0f2140',
          950: '#09152b',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 33, 64, 0.06), 0 1px 2px -1px rgba(15, 33, 64, 0.04)',
        'card-hover': '0 10px 25px -5px rgba(15, 33, 64, 0.08), 0 4px 10px -6px rgba(15, 33, 64, 0.04)',
      },
    },
  },
  plugins: [],
};
