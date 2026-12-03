import { ImageResponse } from "next/og";

export const alt =
  "Graveyard Shift: a moonlit graveyard of rejected job applications";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Satori cannot read Tailwind, so these are the grave-* token values.
const BG = "#0a0a0f"; // grave-bg
const SKY = "#1a1a2e"; // grave-mid
const STONE = "#2a2a3e"; // grave-stone
const MOON = "#f0e8c0"; // grave-moon
const FOG = "#c8c8d8"; // grave-fog
const GHOST = "#a8b8d8"; // grave-ghost

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: `linear-gradient(180deg, ${BG} 0%, ${SKY} 100%)`,
        }}
      >
        {/* Moon */}
        <div
          style={{
            position: "absolute",
            top: 60,
            right: 120,
            width: 130,
            height: 130,
            borderRadius: 65,
            background: MOON,
            display: "flex",
          }}
        />

        {/* Title block */}
        <div
          style={{
            position: "absolute",
            top: 130,
            left: 80,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 112,
              color: MOON,
              fontFamily: "serif",
            }}
          >
            Graveyard Shift
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 40,
              color: FOG,
              marginTop: 16,
            }}
          >
            Every rejection gets an autopsy.
          </div>
        </div>

        {/* Ground */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 70,
            background: BG,
            display: "flex",
          }}
        />

        {/* Rounded tombstone */}
        <div
          style={{
            position: "absolute",
            left: 120,
            bottom: 60,
            width: 150,
            height: 190,
            background: STONE,
            borderTopLeftRadius: 75,
            borderTopRightRadius: 75,
            border: `3px solid ${GHOST}`,
            display: "flex",
          }}
        />

        {/* Cross */}
        <div
          style={{
            position: "absolute",
            left: 460,
            bottom: 60,
            width: 150,
            height: 240,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              width: 44,
              height: 240,
              background: STONE,
              border: `3px solid ${GHOST}`,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 60,
              left: 0,
              display: "flex",
              width: 150,
              height: 44,
              background: STONE,
              border: `3px solid ${GHOST}`,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 63,
              left: 53,
              display: "flex",
              width: 44,
              height: 38,
              background: STONE,
            }}
          />
        </div>

        {/* Obelisk */}
        <div
          style={{
            position: "absolute",
            left: 820,
            bottom: 60,
            width: 110,
            height: 300,
            background: STONE,
            borderTopLeftRadius: 14,
            borderTopRightRadius: 14,
            border: `3px solid ${GHOST}`,
            display: "flex",
          }}
        />
      </div>
    ),
    size,
  );
}
