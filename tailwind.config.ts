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
        "diff-added": "rgba(46,160,67,0.15)",
        "diff-removed": "rgba(248,81,73,0.15)",
        "diff-modified": "rgba(210,153,34,0.15)",
        "diff-added-text": "#7ee787",
        "diff-removed-text": "#f97583",
        "diff-modified-text": "#d29922",
        "risk-low": "#3fb950",
        "risk-medium": "#d29922",
        "risk-high": "#f85149",
        "risk-critical": "#bc8cff",
        surface: {
          0: "#0a0a0f",
          1: "#0f1018",
          2: "#161622",
          3: "#1e1e2e",
          4: "#262637",
        },
        accent: {
          DEFAULT: "#818cf8",
          light: "#a5b4fc",
          dim: "#6366f1",
          glow: "rgba(129,140,248,0.15)",
        },
        "txt-primary": "#e2e8f0",
        "txt-secondary": "#94a3b8",
        "txt-muted": "#64748b",
        "border-subtle": "rgba(255,255,255,0.06)",
        "border-default": "rgba(255,255,255,0.10)",
        github: {
          bg: "#0a0a0f",
          "bg-secondary": "#0f1018",
          "bg-tertiary": "#1e1e2e",
          border: "rgba(255,255,255,0.08)",
          text: "#e2e8f0",
          "text-secondary": "#94a3b8",
          accent: "#818cf8",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
      animation: {
        "fade-in": "fadeIn 0.6s ease-out",
        "slide-up": "slideUp 0.5s cubic-bezier(0.16,1,0.3,1)",
        "slide-down": "slideDown 0.5s cubic-bezier(0.16,1,0.3,1)",
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        shimmer: "shimmer 2s linear infinite",
        "gradient-x": "gradientX 6s ease infinite",
        "glow-pulse": "glowPulse 3s ease-in-out infinite",
        float: "float 6s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        slideDown: {
          "0%": { opacity: "0", transform: "translateY(-16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        gradientX: {
          "0%, 100%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
        },
        glowPulse: {
          "0%, 100%": { opacity: "0.4" },
          "50%": { opacity: "0.8" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
      },
      backgroundSize: {
        "300%": "300% 300%",
      },
    },
  },
  plugins: [],
};
export default config;
