export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#8b5cf6',
        secondary: '#FFC107',
        bg: {
          DEFAULT: '#0d0e17',
          card: '#191b28',
          input: '#1f2233',
        },
        accent: {
          purple: '#8b5cf6',
          green: '#22c55e',
          gold: '#eab308',
        },
      },
    },
  },
  plugins: [],
}
