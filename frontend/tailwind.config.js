const tiger = {
  DEFAULT: "#F08A24",
  light: "#FFB25E",
  deep: "#C4600A",
};

const tapioca = {
  DEFAULT: "#1F150D",
  raised: "#2E2117",
  line: "#3D2D20",
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: "#9A4A0F",
          hover: "#7A3A0B",
          soft: "#FFF1E2",
        },
        tiger,
        tapioca,
        sugar: "#7A3E12",
        surface: {
          DEFAULT: "#FBFAF7",
          cream: "#F1E2CF",
        },
        status: {
          ok: "#1E7A3C",
          "ok-soft": "#F0FAF3",
          warning: "#B45309",
          "warning-soft": "#FFF7ED",
          danger: "#C0362C",
          "danger-soft": "#FDF1EF",
          "danger-hover": "#9F2B22",
        },
        sidebar: {
          DEFAULT: tapioca.DEFAULT,
          active: tapioca.raised,
          accent: tiger.light,
          text: "#FBF4EA",
          muted: "#B5A595",
        },
        ink: {
          50: "#FAF8F5",
          100: "#F3EFE9",
          200: "#E7E0D6",
          300: "#D3C8BA",
          400: "#A3968A",
          500: "#6E6157",
          600: "#5A4D43",
          700: "#3F342C",
          900: "#1F150D",
        },
      },
      zIndex: {
        sticky: "10",
        overlay: "20",
        drawer: "30",
        dialog: "40",
      },
      fontFamily: {
        sans: ["Geologica Variable", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Dela Gothic One", "Geologica Variable", "ui-sans-serif", "sans-serif"],
      },
      borderRadius: {
        cup: "1.25rem",
      },
      boxShadow: {
        card: "0 1px 0 rgb(31 21 13 / 0.04), 0 1px 2px rgb(31 21 13 / 0.06)",
        lift: "0 12px 32px -12px rgb(31 21 13 / 0.35)",
      },
      keyframes: {
        pour: {
          from: { transform: "translateY(-12%)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
      },
      animation: {
        pour: "pour 900ms cubic-bezier(0.22, 1, 0.36, 1) both",
      },
    },
  },
  plugins: [],
};
