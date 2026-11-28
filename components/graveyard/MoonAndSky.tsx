"use client";

export function MoonAndSky() {
  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      {/* Night sky gradient */}
      <div className="absolute inset-0 bg-night-sky" />

      {/* Stars */}
      <Stars />

      {/* Moon */}
      <div className="absolute top-12 right-16 md:top-16 md:right-24 animate-moon-pulse">
        <div
          className="relative w-20 h-20 md:w-28 md:h-28 rounded-full"
          style={{
            background:
              "radial-gradient(circle at 35% 35%, #fffff0, #f0e8c0 50%, #d4c890)",
            boxShadow:
              "0 0 30px #f0e8c066, 0 0 60px #f0e8c033, 0 0 100px #f0e8c011",
          }}
        >
          {/* Moon craters */}
          <div
            className="absolute rounded-full bg-black/10"
            style={{ width: "20%", height: "20%", top: "30%", left: "60%" }}
          />
          <div
            className="absolute rounded-full bg-black/8"
            style={{ width: "12%", height: "12%", top: "55%", left: "25%" }}
          />
          <div
            className="absolute rounded-full bg-black/6"
            style={{ width: "16%", height: "16%", top: "20%", left: "35%" }}
          />
        </div>
      </div>

      {/* Fog layers */}
      <div
        className="absolute bottom-0 left-0 right-0 animate-fog-drift"
        style={{
          height: "180px",
          background:
            "linear-gradient(to top, rgba(168,184,216,0.18) 0%, rgba(168,184,216,0.08) 60%, transparent 100%)",
          filter: "blur(12px)",
        }}
      />
      <div
        className="absolute bottom-0 left-[-20%] right-[-20%] animate-fog-drift-2"
        style={{
          height: "120px",
          background:
            "linear-gradient(to top, rgba(200,200,220,0.12) 0%, rgba(200,200,220,0.04) 60%, transparent 100%)",
          filter: "blur(20px)",
        }}
      />

      {/* Ground */}
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{
          height: "120px",
          background:
            "linear-gradient(to top, #0d1a0d 0%, #0d1a0d 40%, #0f200f 70%, transparent 100%)",
        }}
      />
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
