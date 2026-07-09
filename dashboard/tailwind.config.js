/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      keyframes: {
        fadeInUp: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        pulseBorder: {
          "0%, 100%": { borderColor: "rgba(248, 113, 113, 0.5)" },
          "50%": { borderColor: "rgba(248, 113, 113, 1)" },
        },
      },
      animation: {
        "fade-in-up": "fadeInUp 0.4s ease-out both",
        "pulse-border": "pulseBorder 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
