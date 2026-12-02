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
        "drip": "drip 6s ease-in infinite",
        "drop": "drop 6s ease-in infinite",
        "blink": "blink 6s ease-in-out infinite",
        "flap": "flap 0.55s ease-in-out infinite alternate",
        "fly": "fly 32s linear infinite",
        "wisp": "wisp 5s ease-out infinite",
        "phase": "phase 3.4s steps(1, end) infinite",
        "dawn": "dawn 7s ease-in-out 1",
        "sunrise": "sunrise 7s ease-out 1",
        // Interface feedback (also off under reduced motion)
        "tremble": "tremble 0.45s ease-in-out 1",
        "rise": "rise 0.28s ease-out 1",
        "fade-in": "fadeIn 0.2s ease-out 1",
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
        // Blood creeping down from the title, and a drop falling from it
        drip: {
          "0%": { transform: "scaleY(0.25)" },
          "55%, 100%": { transform: "scaleY(1)" },
        },
        drop: {
          "0%, 58%": { opacity: "0", transform: "translateY(0)" },
          "62%": { opacity: "1", transform: "translateY(2px)" },
          "100%": { opacity: "0", transform: "translateY(14px)" },
        },
        // Eyes in the dark, blinking now and then
        blink: {
          "0%, 90%, 100%": { transform: "scaleY(1)" },
          "94%": { transform: "scaleY(0.08)" },
        },
        // A raven's wingbeat, and its long circuit across the sky
        flap: {
          "0%": { transform: "scaleY(1)" },
          "100%": { transform: "scaleY(-0.55)" },
        },
        fly: {
          "0%": { transform: "translate(105vw, 0)" },
          "25%": { transform: "translate(75vw, -18px)" },
          "50%": { transform: "translate(45vw, 12px)" },
          "75%": { transform: "translate(15vw, -10px)" },
          "100%": { transform: "translate(-15vw, 0)" },
        },
        // Mist rising off a freshly dug grave
        wisp: {
          "0%": { opacity: "0", transform: "translateY(0) scaleX(1)" },
          "25%": { opacity: "0.5" },
          "100%": { opacity: "0", transform: "translateY(-48px) scaleX(2.2)" },
        },
        // A ghost glitching in and out of this world
        phase: {
          "0%, 40%, 58%, 100%": { opacity: "1" },
          "44%": { opacity: "0.25" },
          "47%": { opacity: "0.9" },
          "50%": { opacity: "0.15" },
          "53%": { opacity: "0.8" },
        },
        // An offer: dawn breaks over the graveyard for a few seconds
        dawn: {
          "0%": { opacity: "0" },
          "22%, 70%": { opacity: "1" },
          "100%": { opacity: "0" },
        },
        sunrise: {
          "0%": { transform: "translate(-50%, 60%)" },
          "65%, 100%": { transform: "translate(-50%, 12%)" },
        },
        // Interface feedback
        tremble: {
          "0%, 100%": { transform: "translate(0, 0) rotate(0)" },
          "20%": { transform: "translate(-1px, 0) rotate(-0.7deg)" },
          "40%": { transform: "translate(1px, -1px) rotate(0.7deg)" },
          "60%": { transform: "translate(-1px, 1px) rotate(-0.4deg)" },
          "80%": { transform: "translate(1px, 0) rotate(0.3deg)" },
        },
        rise: {
          "0%": { opacity: "0", transform: "translateY(14px) scale(0.98)" },
          "100%": { opacity: "1", transform: "none" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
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
