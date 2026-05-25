import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "diff-added": "#1a3a1a",
        "diff-removed": "#3a1a1a",
        "diff-modified": "#3a3a1a",
        "diff-added-text": "#7ee787",
        "diff-removed-text": "#f97583",
        "diff-modified-text": "#d29922",
        "risk-low": "#2ea043",
        "risk-medium": "#d29922",
        "risk-high": "#f85149",
        "risk-critical": "#a371f7",
        github: {
          bg: "#0d1117",
          "bg-secondary": "#161b22",
          "bg-tertiary": "#21262d",
          border: "#30363d",
          text: "#c9d1d9",
          "text-secondary": "#8b949e",
          accent: "#58a6ff",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
      animation: {
        "fade-in": "fadeIn 0.5s ease-out",
        "slide-up": "slideUp 0.3s ease-out",
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        shimmer: "shimmer 2s linear infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
