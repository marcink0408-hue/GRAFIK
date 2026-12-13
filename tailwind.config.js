/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        plasma: {
          black: '#050505',
          red: '#ff003c',
          redGlow: '#ff4d55',
          redDark: '#330000',
          neon: '#ff0055',
        },
      },
      boxShadow: {
        'plasma-red': '0 0 20px rgba(255, 0, 60, 0.5), 0 0 40px rgba(255, 0, 60, 0.3)',
        'plasma-red-strong': '0 0 30px rgba(255, 0, 60, 0.8), 0 0 60px rgba(255, 0, 60, 0.5)',
        'plasma-inner': 'inset 0 0 20px rgba(255, 0, 60, 0.2)',
      },
      animation: {
        'plasma-pulse': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'plasma-streak': 'streak 3s linear infinite',
        'plasma-glow': 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        streak: {
          '0%': { transform: 'translateX(-100%) translateY(-100%)', opacity: '0' },
          '50%': { opacity: '0.6' },
          '100%': { transform: 'translateX(100%) translateY(100%)', opacity: '0' },
        },
        glow: {
          '0%': { boxShadow: '0 0 20px rgba(255, 0, 60, 0.4)' },
          '100%': { boxShadow: '0 0 40px rgba(255, 0, 60, 0.8)' },
        },
      },
    },
  },
  plugins: [],
}