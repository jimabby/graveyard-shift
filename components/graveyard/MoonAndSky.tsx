"use client";

import type { MoonPhase, Omens } from "@/lib/types";
import { useReducedMotion } from "@/lib/useReducedMotion";

/** The moon's look per phase: pale (no deaths in 30 days), ominous (1–2), blood (3+) */
const MOON: Record<MoonPhase, { surface: string; glow: string; sky: string | null }> = {
  pale: {
    surface: "radial-gradient(circle at 35% 35%, #fffff0, #f0e8c0 50%, #d4c890)",
    glow: "0 0 30px #f0e8c066, 0 0 60px #f0e8c033, 0 0 100px #f0e8c011",
    sky: null,
  },
  ominous: {
    surface: "radial-gradient(circle at 35% 35%, #fff2dc, #e8b46c 50%, #a8682c)",
    glow: "0 0 30px #e8a05877, 0 0 70px #c8783a44, 0 0 120px #a0502a22",
    sky: "radial-gradient(circle at 85% 12%, rgba(168,96,40,0.16), transparent 45%)",
  },
  blood: {
    surface: "radial-gradient(circle at 35% 35%, #ffb4a0, #c8382a 50%, #5a0e0e)",
    glow: "0 0 34px #d0302a99, 0 0 80px #a0181877, 0 0 150px #80101044",
    sky: "radial-gradient(circle at 85% 12%, rgba(150,16,16,0.32), transparent 50%)",
  },
};

interface MoonAndSkyProps {
  omens: Omens;
  /** Increments when a new grave appears; each new value strikes lightning once */
  strike: number;
  /** Walking through time: the sky takes an old photograph's sepia */
  past?: boolean;
  /** Increments when an application becomes an offer; each new value breaks the dawn once */
  dawn?: number;
}

export function MoonAndSky({ omens, strike, past = false, dawn = 0 }: MoonAndSkyProps) {
  const moon = MOON[omens.moon];
  const reducedMotion = useReducedMotion();

  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      {/* Night sky gradient */}
      <div className="absolute inset-0 bg-night-sky" />

      {/* The moon tints the sky around it as deaths mount */}
      {moon.sky && (
        <div className="absolute inset-0 transition-opacity duration-1000" style={{ background: moon.sky }} />
      )}

      {/* Stars */}
      <Stars />

      {/* Moon */}
      <div className="absolute top-12 right-16 md:top-16 md:right-24 animate-moon-pulse">
        <div
          className="relative w-20 h-20 md:w-28 md:h-28 rounded-full transition-all duration-1000"
          style={{ background: moon.surface, boxShadow: moon.glow }}
        >
          {/* Moon craters */}
          <div
            className="absolute rounded-full bg-black/10"
            style={{ width: "20%", height: "20%", top: "30%", left: "60%" }}
          />
          <div
            className="absolute rounded-full bg-black/10"
            style={{ width: "12%", height: "12%", top: "55%", left: "25%" }}
          />
          <div
            className="absolute rounded-full bg-black/10"
            style={{ width: "16%", height: "16%", top: "20%", left: "35%" }}
          />
        </div>
      </div>

      {/* Ravens circle while applications wait for news */}
      <Ravens count={Math.min(omens.waiting, 5)} />

      {/* Lightning: once per new grave, never under reduced motion */}
      {strike > 0 && !reducedMotion && <Lightning key={strike} seed={strike} />}

      {/* Fog layers: thicker with every ghost */}
      <div className="absolute inset-0 transition-opacity duration-1000" style={{ opacity: omens.fog }}>
        <div
          className="absolute bottom-0 left-0 right-0 animate-fog-drift"
          style={{
            height: "220px",
            background:
              "linear-gradient(to top, rgba(168,184,216,0.2) 0%, rgba(168,184,216,0.08) 60%, transparent 100%)",
            filter: "blur(12px)",
          }}
        />
        <div
          className="absolute bottom-0 left-[-20%] right-[-20%] animate-fog-drift-2"
          style={{
            height: "150px",
            background:
              "linear-gradient(to top, rgba(200,200,220,0.14) 0%, rgba(200,200,220,0.05) 60%, transparent 100%)",
            filter: "blur(20px)",
          }}
        />
      </div>

      {/* An offer: dawn breaks, the sun rising behind the graves; never under reduced motion */}
      {dawn > 0 && !reducedMotion && <Dawn key={dawn} />}

      {/* Ground */}
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{
          height: "120px",
          background:
            "linear-gradient(to top, #0d1a0d 0%, #0d1a0d 40%, #0f200f 70%, transparent 100%)",
        }}
      />

      {/* Darkness closing in from the edges: the share of applications that died */}
      <div
        className="absolute inset-0 transition-opacity duration-1000"
        style={{
          background: `radial-gradient(ellipse at 50% 40%, transparent 45%, rgba(0,0,0,${omens.gloom.toFixed(2)}) 100%)`,
        }}
      />

      {/* Eyes in the dark: one pair per grave the coroner hasn't examined yet */}
      <WatchingEyes count={Math.min(omens.unexamined, 4)} />

      {/* The past, seen like an old photograph */}
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{
          opacity: past ? 1 : 0,
          background: "linear-gradient(to bottom, rgba(130,95,40,0.16), rgba(90,60,20,0.24))",
        }}
      />
    </div>
  );
}

/** Where each pair of eyes watches from: the dark edges, away from the content */
const EYE_SPOTS = [
  { left: "3%", top: "58%", duration: "6.5s", delay: "-1.2s" },
  { left: "94%", top: "47%", duration: "8s", delay: "-4s" },
  { left: "6%", top: "78%", duration: "7.2s", delay: "-2.6s" },
  { left: "91%", top: "71%", duration: "5.8s", delay: "-0.4s" },
];

function WatchingEyes({ count }: { count: number }) {
  return (
    <>
      {EYE_SPOTS.slice(0, count).map((spot) => (
        <div
          key={spot.left + spot.top}
          className="absolute flex gap-2.5 animate-blink"
          style={{ left: spot.left, top: spot.top, animationDuration: spot.duration, animationDelay: spot.delay }}
        >
          {[0, 1].map((eye) => (
            <span
              key={eye}
              className="block w-2.5 h-1.5 rounded-full"
              style={{
                background: "radial-gradient(circle, #fff6b0 0%, #e8c040 55%, #a07010 100%)",
                boxShadow: "0 0 6px #e8c040, 0 0 16px #c8901888",
              }}
            />
          ))}
        </div>
      ))}
    </>
  );
}

/** Each raven's height, size and pace across the sky (negative delays start them mid-flight) */
const RAVEN_PATHS = [
  { top: "14%", scale: 1, duration: "34s", delay: "-6s" },
  { top: "24%", scale: 0.75, duration: "41s", delay: "-22s" },
  { top: "9%", scale: 0.6, duration: "47s", delay: "-35s" },
  { top: "31%", scale: 0.85, duration: "38s", delay: "-14s" },
  { top: "19%", scale: 0.5, duration: "52s", delay: "-44s" },
];

function Ravens({ count }: { count: number }) {
  return (
    <>
      {RAVEN_PATHS.slice(0, count).map((path) => (
        <div
          key={path.top}
          className="absolute left-0 animate-fly"
          style={{ top: path.top, animationDuration: path.duration, animationDelay: path.delay }}
        >
          <svg
            viewBox="0 0 60 30"
            className="w-20 h-10"
            style={{ transform: `scale(${path.scale})`, filter: "drop-shadow(0 0 1px rgba(155,109,255,0.45))" }}
          >
            {/* Wings beat around the body's line */}
            <g className="animate-flap" style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
              <path d="M28 16 Q 18 2 4 6 Q 16 10 26 18 Z" fill="#06060a" />
              <path d="M32 16 Q 42 2 56 6 Q 44 10 34 18 Z" fill="#06060a" />
            </g>
            <ellipse cx="30" cy="17" rx="9" ry="3.6" fill="#06060a" />
            <circle cx="21" cy="15.5" r="2.8" fill="#06060a" />
            <path d="M18.6 15 L 13.5 16.2 L 18.6 17.1 Z" fill="#06060a" />
            <path d="M38.5 16.5 L 45 13.8 L 44 19.8 Z" fill="#06060a" />
          </svg>
        </div>
      ))}
    </>
  );
}

/** Dawn for an offer: warm light floods up the sky and a sun rises behind the graves, then night returns */
function Dawn() {
  return (
    <div className="absolute inset-0 opacity-0 animate-dawn">
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(to top, rgba(255,176,96,0.55) 0%, rgba(255,128,120,0.32) 24%, rgba(150,120,210,0.14) 52%, transparent 78%)",
        }}
      />
      <div
        className="absolute left-1/2 bottom-0 w-[30rem] h-[30rem] rounded-full animate-sunrise"
        style={{
          transform: "translate(-50%, 60%)",
          background:
            "radial-gradient(circle, rgba(255,244,200,0.95) 0%, rgba(255,196,110,0.75) 22%, rgba(255,150,90,0.25) 45%, transparent 68%)",
        }}
      />
    </div>
  );
}

/** A single strike: the sky flashes and a bolt forks down behind the graves */
function Lightning({ seed }: { seed: number }) {
  // Strikes land at the sides of the sky, never behind the centred title and stats
  const offset = (seed * 13) % 16;
  const left = seed % 2 === 1 ? 4 + offset : 68 + offset;
  return (
    <div className="absolute inset-0 opacity-0 animate-lightning">
      <div className="absolute inset-0" style={{ background: "rgba(190,200,255,0.22)" }} />
      <svg
        className="absolute top-0 h-[55%]"
        style={{ left: `${left}%`, filter: "drop-shadow(0 0 8px #c8d0ff) drop-shadow(0 0 18px #8890ff)" }}
        viewBox="0 0 60 300"
        fill="none"
      >
        <path
          d="M34 0 L22 70 L36 74 L16 150 L30 152 L8 240 L12 242 L4 300"
          stroke="#eef0ff"
          strokeWidth="2.5"
          strokeLinejoin="bevel"
        />
        <path d="M22 70 L44 112 L40 118 L52 160" stroke="#dfe3ff" strokeWidth="1.4" />
      </svg>
    </div>
  );
}

function Stars() {
  // Deterministic star positions (seeded to avoid hydration mismatch)
  const stars = Array.from({ length: 80 }, (_, i) => {
    const seed = i * 137.508; // golden angle
    const x = ((seed * 7.3) % 100).toFixed(2);
    const y = ((seed * 3.1) % 60).toFixed(2);
    const size = i % 5 === 0 ? 2 : i % 3 === 0 ? 1.5 : 1;
    const opacity = 0.3 + (i % 7) * 0.1;
    const delay = (i % 13) * 0.4;
    return { x, y, size, opacity, delay };
  });

  return (
    <>
      {stars.map((s, i) => (
        <div
          key={i}
          className="absolute rounded-full bg-white animate-flicker"
          style={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            width: `${s.size}px`,
            height: `${s.size}px`,
            opacity: s.opacity,
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}
    </>
  );
}
