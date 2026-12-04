/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./portfolio.html", "./studio.html", "./src/**/*.{js,html}"],
  theme: {
    extend: {
      colors: {
        bg: "#0B0C0A",
        surface: "#121A16",
        surface2: "#17211C",
        line: "rgba(255,255,255,0.10)",
        ink: "#EDEAE2",
        muted: "#9DA9A2",
        faint: "#74827B",
        gold: "#E5B93E",
        "gold-hover": "#F0CB5E",
        "gold-soft": "rgba(229,185,62,0.12)",
        "gold-line": "rgba(229,185,62,0.30)",
        danger: "#EF4444",
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "system-ui", "Arial", "sans-serif"],
        mono: ["JetBrains Mono", "Cascadia Mono", "Consolas", "monospace"],
      },
      borderRadius: {
        window: "8px",
        control: "6px",
      },
      boxShadow: {
        window: "0 18px 40px rgba(0,0,0,0.45)",
        soft: "0 4px 14px rgba(0,0,0,0.25)",
      },
      fontSize: {
        "2xs": ["10px", "1.35"],
        label: ["9.5px", "1.3"],
      },
    },
  },
  plugins: [],
};
