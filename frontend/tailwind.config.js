/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Розділ 8 plan.md: акцентний колір для кнопок, активного пункту меню, посилань
        accent: {
          DEFAULT: "#4F46E5", // indigo-600
          hover: "#4338CA", // indigo-700
        },
        // основне полотно застосунку — світло-сірий, не чисто білий
        surface: "#F9FAFB",
        // семантичні кольори — лише для сенсу (стан залишку), не для декору
        status: {
          ok: "#16A34A", // green-600 — залишок у нормі
          warning: "#D97706", // amber-600 — близько до порогу
          danger: "#DC2626", // red-600 — дефіцит / критичний стан
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
