import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#07111C",
          900: "#0E2439",
          800: "#16334E",
          700: "var(--color-navy-700)",
          100: "#E6EEF5",
          50: "#F2F6FA",
        },
        teal: {
          700: "var(--color-teal-700)",
          600: "var(--color-teal-600)",
          500: "#14B8A6",
          100: "var(--color-teal-100)",
          50: "var(--color-teal-50)",
        },
        canvas: "var(--color-canvas)",
        surface: "var(--color-surface)",
        ink: "var(--color-ink)",
        muted: "var(--color-muted)",
        line: "var(--color-line)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
