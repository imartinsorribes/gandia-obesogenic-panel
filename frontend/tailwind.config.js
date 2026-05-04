/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0a0e14',
          900: '#0f141c',
          800: '#151c26',
          700: '#1c2533',
          600: '#2a3447',
          500: '#3a4558',
          400: '#5a6478',
          300: '#8b94a8',
          200: '#b8c0d0',
          100: '#dde2eb',
        },
        accent: {
          DEFAULT: '#4f8cff',
          soft: '#7da7ff',
          deep: '#1f4ea8',
        },
        risk: {
          low: '#3aa674',
          mid: '#d4a13a',
          high: '#c25b3a',
          severe: '#7a1f1f',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      letterSpacing: {
        institutional: '0.04em',
      },
      boxShadow: {
        panel: '0 1px 0 0 rgba(255,255,255,0.04) inset, 0 8px 24px rgba(0,0,0,0.35)',
      },
    },
  },
  plugins: [],
}
