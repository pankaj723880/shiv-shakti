/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#0F172A",
        groceryGreen: "#15803D",
        appBg: "#F4F6F8",
        cardBg: "#FFFFFF",
        textDark: "#0F172A",
        textSecondary: "#475569",
        textMuted: "#64748B",
        cardBorder: "#E2E8F0"
      }
    },
  },
  plugins: [],
}
