/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        midnight: {
          bg: '#101C2C',
          sidebar: '#0B1724',
          card: '#182A38',
          teal: '#123B3A',
          cyan: '#20C9C3',
          green: '#75B989',
          text: '#F1F5F3',
          muted: '#A7B8B5',
          amber: '#F2B65D',
          coral: '#E76F65',
        },
      },
    },
  },
  plugins: [],
}
