/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        coral: {
          DEFAULT: '#FF6B6B',
          dark: '#E85555',
          soft: '#FFF0F0',
        },
        warmOrange: {
          DEFAULT: '#FF9F43',
          dark: '#E88A2E',
          soft: '#FFF4E6',
        },
        skyBlue: {
          DEFAULT: '#54A0FF',
          dark: '#2E86DE',
          soft: '#EBF4FF',
        },
        lavender: {
          DEFAULT: '#A29BFE',
          dark: '#7D74F4',
          soft: '#F2F0FF',
        },
        warmWhite: '#FFFDF8',
        navy: {
          DEFAULT: '#263238',
          light: '#37474F',
          muted: '#546E7A',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Outfit"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
