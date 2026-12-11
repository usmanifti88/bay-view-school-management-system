/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4fa',
          100: '#dce6f3',
          700: '#183b69',
          800: '#102d52',
          900: '#0a1e38'
        },
        accent: '#e5a84b'
      },
      boxShadow: {
        card: '0 12px 30px rgba(17, 40, 73, 0.06)'
      }
    }
  },
  plugins: []
};
