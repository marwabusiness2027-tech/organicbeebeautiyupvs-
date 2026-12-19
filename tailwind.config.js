/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        wine: { DEFAULT: '#6e2f3a', 700: '#873f4c', 900: '#4a1d26' },
        gold: { DEFAULT: '#d9a441', 600: '#946a1c', 100: '#f8ecd0' },
        ivory: '#fff9f4',
        cream: '#fbeee9',
        blush: '#f2cfc6',
      },
      fontFamily: { sans: ['Tajawal', 'Cairo', 'system-ui', 'sans-serif'] },
      boxShadow: { soft: '0 8px 30px rgba(110,47,58,.10)' },
    },
  },
  plugins: [],
};
