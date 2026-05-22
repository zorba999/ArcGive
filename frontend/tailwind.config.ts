import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        serif: ["var(--font-fraunces)", "Georgia", "serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        ink: {
          DEFAULT: "#0E0E0C",
          soft: "#1B1B18",
        },
        paper: {
          DEFAULT: "#F5F1E8",
          soft: "#ECE6D5",
        },
        rule: {
          DEFAULT: "#0E0E0C",
          dim: "rgba(14,14,12,0.18)",
        },
        slug: {
          DEFAULT: "#B98A4B", // warm tan/gold — the brass slug
          soft: "#D4AC7B",
        },
        accent: {
          DEFAULT: "#1F4A3A", // hand-set forest green for stable/USDC
        },
      },
      typography: {
        DEFAULT: { css: { maxWidth: "65ch" } },
      },
      animation: {
        marquee: "marquee 60s linear infinite",
        ticker: "ticker 1.4s ease-out",
      },
      keyframes: {
        marquee: {
          "0%":   { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        ticker: {
          "0%":   { transform: "translateY(8px)", opacity: "0" },
          "100%": { transform: "translateY(0)",   opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
