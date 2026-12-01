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
        grave: {
          bg: "#0a0a0f",
          dark: "#0d0d1a",
          mid: "#1a1a2e",
          stone: "#2a2a3e",
          fog: "#c8c8d8",
          moon: "#f0e8c0",
          accent: "#7c5cbf",
          ghost: "#a8b8d8",
          blood: "#8b1a1a",
          moss: "#2d5a3d",
          gold: "#c8a84b",
          glow: "#9b6dff",
          // Text tokens (costume-polish spec); contrast is on grave-bg
          muted: "#8888a8", // 5.77:1 secondary text, hints
          dim: "#7878a8", // 4.75:1 de-emphasised text
          subtle: "#7888a8", // 5.54:1 ghost-panel secondary text
          label: "#9898b8", // 7.07:1 form labels
          lift: "#c8a8ff", // 9.88:1 resurrection / primary accent text
          rise: "#e08080", // 7.12:1 danger text
          reject: "#e06060", // 5.65:1 Rejected badge
          alive: "#6acc7a", // 9.90:1 Active / "Still Alive"
          green: "#4a8a5a", // 4.77:1 Active headings, 16px+ only
        },
      },
      fontFamily: {
        spooky: ["'IM Fell English SC'", "Georgia", "serif"],
        body: ["'IM Fell English'", "Georgia", "serif"],
        mono: ["'Courier Prime'", "Courier New", "monospace"],
      },
      animation: {
        "fog-drift": "fogDrift 20s ease-in-out infinite alternate",
        "fog-drift-2": "fogDrift2 25s ease-in-out infinite alternate",
        "ghost-float": "ghostFloat 4s ease-in-out infinite",
        "grave-glow": "graveGlow 2s ease-in-out infinite alternate",
        "moon-pulse": "moonPulse 8s ease-in-out infinite alternate",
        "flicker": "flicker 3s linear infinite",
        // Omens (spooky-ui.md): all stop under prefers-reduced-motion (globals.css)
        "claw": "claw 4.5s ease-in-out infinite",
        "lightning": "lightning 1.2s ease-out 1",
        "ecg": "ecg 1.8s linear infinite",
      },
      keyframes: {
        fogDrift: {
          "0%": { transform: "translateX(-5%) scaleY(1)", opacity: "0.6" },
          "100%": { transform: "translateX(5%) scaleY(1.1)", opacity: "0.4" },
        },
        fogDrift2: {
          "0%": { transform: "translateX(5%) scaleY(0.9)", opacity: "0.3" },
          "100%": { transform: "translateX(-8%) scaleY(1.2)", opacity: "0.5" },
        },
        ghostFloat: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-12px)" },
        },
        graveGlow: {
          "0%": { boxShadow: "0 0 10px #9b6dff44, 0 0 20px #9b6dff22" },
          "100%": { boxShadow: "0 0 20px #9b6dff88, 0 0 40px #9b6dff44" },
        },
        moonPulse: {
          "0%": { filter: "drop-shadow(0 0 20px #f0e8c088)" },
          "100%": { filter: "drop-shadow(0 0 40px #f0e8c0cc)" },
        },
        flicker: {
          "0%, 95%, 100%": { opacity: "1" },
          "96%": { opacity: "0.4" },
          "97%": { opacity: "1" },
          "98%": { opacity: "0.6" },
          "99%": { opacity: "1" },
        },
        // A hand clawing up out of the earth, resting between attempts
        claw: {
          "0%, 50%, 100%": { transform: "translateY(9px) rotate(-5deg)" },
          "66%": { transform: "translateY(0) rotate(4deg)" },
          "76%": { transform: "translateY(3px) rotate(-3deg)" },
          "86%": { transform: "translateY(1px) rotate(2deg)" },
        },
        // One lightning strike: flash, flicker, darkness
        lightning: {
          "0%": { opacity: "0" },
          "4%": { opacity: "1" },
          "9%": { opacity: "0.15" },
          "14%": { opacity: "0.85" },
          "40%": { opacity: "0" },
          "100%": { opacity: "0" },
        },
        // An ECG trace drawing across: the coroner at work
        ecg: {
          "0%": { strokeDashoffset: "240" },
          "100%": { strokeDashoffset: "0" },
        },
      },
      backgroundImage: {
        "night-sky": "linear-gradient(to bottom, #020208 0%, #0a0a1f 40%, #1a1a2e 70%, #0d1a0d 100%)",
      },
    },
  },
  plugins: [],
};

export default config;
