import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#08110f",
          900: "#111816",
          700: "#2b3430",
          500: "#66716b"
        },
        pitch: {
          700: "#126144",
          600: "#16724f",
          500: "#1f8a62",
          100: "#e8f5ef"
        },
        signal: {
          500: "#d99a22",
          100: "#fff5df"
        },
        line: "#dbe3df"
      },
      boxShadow: {
        panel: "0 18px 50px rgba(8, 17, 15, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;
