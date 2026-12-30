/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: {
          main: "#0B0D12",
          secondary: "#12151C",
          card: "#191D27",
        },
        border: {
          subtle: "#292E3A",
        },
        accent: {
          primary: "#8B5CF6",
          secondary: "#22D3EE",
        },
        text: {
          primary: "#F8FAFC",
          secondary: "#94A3B8",
        },
        status: {
          success: "#22C55E",
          error: "#EF4444",
        },
      },
      fontFamily: {
        sans: ['"Inter"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
    },
  },
  plugins: [],
};
