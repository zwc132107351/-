/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        // 复古地图色调
        ink: {
          50: "#f7f4ed",
          100: "#f5ecd9",
          200: "#ebe0c4",
          300: "#dcc9a3",
          400: "#c8ac7a",
          500: "#b8945a",
          600: "#a37d48",
          700: "#8a673e",
          800: "#6d5135",
          900: "#3d2817",
        },
        moss: {
          50: "#f0f4ed",
          100: "#dfe8d8",
          200: "#c1d3b3",
          300: "#9bb886",
          400: "#7ba05b",
          500: "#5d8540",
          600: "#486a31",
          700: "#1a3d2e",
          800: "#153226",
          900: "#102820",
        },
        amber: {
          50: "#fef6e7",
          100: "#fde4b8",
          200: "#fbc878",
          300: "#f9a836",
          400: "#e08c1a",
          500: "#d97706",
          600: "#b35e04",
          700: "#8c480a",
          800: "#653408",
          900: "#3f2005",
        },
      },
      fontFamily: {
        display: ['"Fraunces"', '"Noto Sans SC"', "serif"],
        sans: ['"Outfit"', '"Noto Sans SC"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 2px 8px -2px rgba(61, 40, 23, 0.12), 0 4px 16px -4px rgba(61, 40, 23, 0.08)",
        cardHover: "0 4px 16px -2px rgba(61, 40, 23, 0.18), 0 8px 24px -4px rgba(61, 40, 23, 0.12)",
        glow: "0 0 0 4px rgba(217, 119, 6, 0.18)",
      },
      keyframes: {
        pulseRing: {
          "0%": { transform: "scale(0.6)", opacity: "0.9" },
          "100%": { transform: "scale(2.4)", opacity: "0" },
        },
        fadeInUp: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        pulseRing: "pulseRing 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        fadeInUp: "fadeInUp 0.4s ease-out both",
        shimmer: "shimmer 1.6s linear infinite",
      },
    },
  },
  plugins: [],
};
