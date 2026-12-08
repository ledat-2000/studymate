/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        brand: {
          primary: '#2563EB',
          primaryHover: '#1D4ED8',
          secondary: '#0EA5E9',
          bg: '#F8FAFC',
          surface: '#FFFFFF',
          text: '#0F172A',
          muted: '#64748B',
          border: '#E2E8F0',
        },
        status: {
          success: '#16A34A',
          warning: '#F59E0B',
          error: '#DC2626',
        },
        level: {
          basic: '#64748B',
          intermediate: '#0EA5E9',
          good: '#2563EB',
          advanced: '#7C3AED',
        },
      },
      borderRadius: {
        card: '12px',
      },
    },
  },
  plugins: [],
};
