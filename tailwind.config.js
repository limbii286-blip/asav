/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './login.html',
    './src/**/*.{js,ts,jsx,tsx}',
    './src-login/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        'asav-navy': '#0B2147',
        'asav-navy-light': '#13346B',
        'asav-navy-deep': '#071633',
        'asav-crimson': '#A81B33',
        'asav-crimson-bright': '#C41E3A',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
