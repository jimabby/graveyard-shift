"use client";

import { useState } from "react";
import { CarvedText } from "@/components/ui/CarvedText";
import type { Application, Weathering } from "@/lib/types";
import {
  daysSince,
  formatLocalDate,
  ghostPresence,
  graveTilt,
  graveWeathering,
  isReadyToResurrect,
  STAGE_TO_TOMBSTONE,
} from "@/lib/types";

/** Screen-reader label in the spooky-ui.md format (costume-polish Requirement 4) */
export function tombstoneAriaLabel(app: Application, risen = false, today?: string): string {
  const verb = app.status === "Ghosted" ? "ghosted" : "rejected";
  const datePart = app.dateOfDeath ? `, ${verb} ${formatLocalDate(app.dateOfDeath)}` : "";
  const statePart = risen
    ? ", risen again as a new application"
    : isReadyToResurrect(app, today)
      ? ", ready to resurrect"
      : "";
  return `Grave: ${app.role} at ${app.company}${datePart}${statePart}`;
}

interface TombstoneProps {
  application: Application;
  /** Today's local date (YYYY-MM-DD), for weathering */
  today: string;
  /** It has already risen as a new application: the grave stands open and empty */
  risen?: boolean;
  /** A dialog is open in front of the graveyard: a new epitaph waits to be carved */
  carvePaused?: boolean;
  /** The coroner's tour points at this stone through data-tour */
  tourAnchor?: string;
  onClick: () => void;
}

export function Tombstone({ application, today, risen = false, carvePaused = false, tourAnchor, onClick }: TombstoneProps) {
  // An epitaph that arrives while this stone stands (a new autopsy) is carved
  // into it; one it already bore when it appeared is simply there
  const [epitaphAtFirst] = useState(application.autopsy?.epitaph);
  const carveEpitaph =
    !!application.autopsy?.epitaph && application.autopsy.epitaph !== epitaphAtFirst;
  const style = application.stageOfDeath
    ? STAGE_TO_TOMBSTONE[application.stageOfDeath]
    : "simple";
  // Judged on the day shown, so walking through time shows when it became ready
  const ready = isReadyToResurrect(application, today) && !risen;
  const weathering = graveWeathering(application.dateOfDeath, today);
  const tilt = graveTilt(application.id, weathering);

  return (
    <button
      onClick={onClick}
      data-tour={tourAnchor}
      className={`
        relative group cursor-pointer transition-transform duration-200
        hover:scale-105 focus-visible:scale-105 pb-5
        ${ready ? "animate-grave-glow rounded-t-lg" : ""}
      `}
      aria-label={tombstoneAriaLabel(application, risen, today)}
    >
      {/* Mist off a fresh grave rises behind the stone, so it never covers the text */}
      {weathering === "fresh" && !risen && <RisingMist />}

      {/* Hovering or focusing a grave makes it shudder: it can be opened */}
      <div className="relative z-10 group-hover:animate-tremble group-focus-visible:animate-tremble">
      <div className="relative" style={{ transform: `rotate(${tilt}deg)`, transformOrigin: "50% 100%" }}>
        <TombstoneShape style={style} ready={ready} weathering={weathering}>
          {/* Tombstone text: only fog and label reach 4.5:1 on the stone */}
          <div className="relative z-10 text-center px-2 py-1 break-words">
            <div className="text-xs font-spooky tracking-wide text-grave-fog">
              {application.company}
            </div>
            <div className="text-xs mt-0.5 italic text-grave-label">
              {application.role}
            </div>
            {application.dateOfDeath && (
              <div className="text-xs mt-1 text-grave-label">
                †{" "}
                {formatLocalDate(application.dateOfDeath, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </div>
            )}
            {application.autopsy?.epitaph && (
              <div className="text-xs mt-1 italic leading-snug font-body text-grave-label">
                &ldquo;
                {carveEpitaph ? (
                  <CarvedText key={application.autopsy.epitaph} text={application.autopsy.epitaph} paused={carvePaused} />
                ) : (
                  application.autopsy.epitaph
                )}
                &rdquo;
              </div>
            )}
          </div>
        </TombstoneShape>
      </div>
      </div>

      {/* The plot of earth the stone stands in: a fresh mound, settled ground, or an empty pit */}
      <div className="absolute inset-0 z-20 pointer-events-none">
        {risen ? <OpenGrave /> : <GravePlot weathering={weathering} />}
      </div>

      {/* Risen: the grave is empty; its application walks among the living */}
      {risen && (
        <div
          className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-spooky text-grave-label"
          aria-hidden="true"
        >
          ☽ Risen
        </div>
      )}

      {/* Ready to resurrect: a hand claws its way out beside the stone */}
      {ready && (
        <div className="absolute inset-0 z-20 pointer-events-none">
          <RisingHand />
        </div>
      )}

      {/* Resurrection label; the button's own label already says so */}
      {ready && (
        <div
          className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-spooky text-grave-glow"
          aria-hidden="true"
        >
          ✦ Rise ✦
        </div>
      )}
    </button>
  );
}

/** Thin wisps of mist rising from the earth either side of a fresh grave */
function RisingMist() {
  return (
    <div aria-hidden="true" className="absolute inset-x-0 bottom-3 h-16 z-0 pointer-events-none">
      {[
        { left: "-8%", delay: "-0.5s", duration: "5s" },
        { left: "2%", delay: "-3s", duration: "6s" },
        { left: "92%", delay: "-1.8s", duration: "5.5s" },
        { left: "102%", delay: "-4.2s", duration: "6.5s" },
      ].map((w) => (
        <span
          key={w.left}
          className="absolute bottom-0 block w-3 h-9 rounded-full opacity-0 animate-wisp"
          style={{
            left: w.left,
            background: "rgba(225,230,245,0.75)",
            filter: "blur(3px)",
            animationDelay: w.delay,
            animationDuration: w.duration,
          }}
        />
      ))}
    </div>
  );
}

/** Fresh graves get a raw mound of turned earth; older ones sit in grassy, settled soil */
function GravePlot({ weathering }: { weathering: Weathering }) {
  if (weathering === "fresh") {
    return (
      // A raw heap of turned earth; it rises only a few pixels over the stone's base
      <svg
        aria-hidden="true"
        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[130%] h-7"
        viewBox="0 0 120 28"
        preserveAspectRatio="none"
      >
        <path d="M0 28 Q 10 8 34 6 Q 60 2 86 6 Q 110 8 120 28 Z" fill="#3a2718" />
        <path d="M6 28 Q 18 12 40 10 Q 60 7 80 10 Q 102 12 114 28 Z" fill="#4d3420" />
        <path d="M14 28 Q 30 16 60 14 Q 90 16 106 28 Z" fill="#5e4027" />
        <circle cx="24" cy="15" r="2.8" fill="#6b4a2e" />
        <circle cx="47" cy="10" r="2.2" fill="#6b4a2e" />
        <circle cx="72" cy="11" r="2.6" fill="#6b4a2e" />
        <circle cx="96" cy="16" r="2" fill="#6b4a2e" />
        <circle cx="60" cy="19" r="1.6" fill="#2a1c10" />
      </svg>
    );
  }
  return (
    <svg
      aria-hidden="true"
      className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[120%] h-4"
      viewBox="0 0 120 16"
      preserveAspectRatio="none"
    >
      <ellipse cx="60" cy="12" rx="60" ry="6" fill="#16110c" />
      {/* Grass tufts; thicker on ancient graves */}
      {[8, 22, 41, 63, 84, 101, 114].map((x, i) =>
        weathering === "ancient" || i % 2 === 0 ? (
          <path
            key={x}
            d={`M${x} 13 l-2 -7 M${x} 13 l1 -8 M${x} 13 l3 -6`}
            stroke={weathering === "ancient" ? "#2f5a35" : "#24402a"}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        ) : null
      )}
    </svg>
  );
}

/**
 * A grave dug open from below: a dark, empty pit in front of the stone, its
 * earth thrown up on both sides, and a few clods scattered where something climbed out
 */
function OpenGrave() {
  return (
    <svg
      aria-hidden="true"
      className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[150%] h-12"
      viewBox="0 0 150 48"
      preserveAspectRatio="none"
    >
      {/* Earth heaped either side */}
      <path d="M0 48 Q 6 16 28 14 Q 44 14 50 28 L 50 48 Z" fill="#3a2718" />
      <path d="M150 48 Q 144 16 122 14 Q 106 14 100 28 L 100 48 Z" fill="#3a2718" />
      <path d="M7 48 Q 14 22 30 21 Q 42 22 47 32 L 47 48 Z" fill="#4d3420" />
      <path d="M143 48 Q 136 22 120 21 Q 108 22 103 32 L 103 48 Z" fill="#4d3420" />
      {/* The pit: a lip of torn earth around darkness */}
      <ellipse cx="75" cy="35" rx="40" ry="11" fill="#2a1c10" />
      <ellipse cx="75" cy="36.5" rx="34.5" ry="8.5" fill="#030305" />
      <path d="M40 34 Q 75 20 110 34" stroke="#6b4a2e" strokeWidth="2" fill="none" />
      {/* Clods flung out */}
      <circle cx="20" cy="9" r="2.6" fill="#5e4027" />
      <circle cx="131" cy="8" r="2.2" fill="#5e4027" />
      <circle cx="56" cy="16" r="1.7" fill="#6b4a2e" />
      <circle cx="95" cy="15" r="1.9" fill="#6b4a2e" />
      <circle cx="38" cy="6" r="1.3" fill="#6b4a2e" />
    </svg>
  );
}

/** A skeletal hand clawing up out of the soil */
function RisingHand() {
  return (
    <div
      aria-hidden="true"
      className="absolute -right-10 bottom-2 w-11 h-16 overflow-hidden pointer-events-none"
    >
      <svg
        viewBox="0 0 40 60"
        className="absolute inset-0 w-full h-full animate-claw"
        style={{ transformOrigin: "50% 100%", filter: "drop-shadow(0 0 5px #b48cffaa)" }}
      >
        <g stroke="#1a1410" strokeWidth="4.4" strokeLinecap="round" fill="none">
          <path d="M16 60 L16 38 M23 60 L23 38" />
          <path d="M14 33 L9 20 L6 12 L7 7 M17 31 L15 16 L14 8 L15 3 M21 31 L22 15 L24 8 L23 4 M25 32 L29 19 L32 13 L33 9 M13 35 L6 30 L2 25" />
        </g>
        <g stroke="#e6ddc4" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M16 60 L16 38 M23 60 L23 38" />
          <path d="M14 33 L9 20 L6 12 L7 7 M17 31 L15 16 L14 8 L15 3 M21 31 L22 15 L24 8 L23 4 M25 32 L29 19 L32 13 L33 9 M13 35 L6 30 L2 25" />
        </g>
        <ellipse cx="19.5" cy="34" rx="8" ry="4" fill="#e6ddc4" stroke="#1a1410" strokeWidth="1" />
        {[[9, 20], [15, 16], [22, 15], [29, 19], [6, 12], [14, 8], [24, 8], [32, 13], [6, 30]].map(
          ([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.5" fill="#f4eedc" />
          )
        )}
      </svg>
      {/* The soil it breaks through */}
      <svg viewBox="0 0 40 10" className="absolute bottom-0 left-0 w-full h-3" preserveAspectRatio="none">
        <path d="M0 10 Q 6 1 14 4 Q 20 0 27 3 Q 34 1 40 10 Z" fill="#2e2016" />
      </svg>
    </div>
  );
}

interface TombstoneShapeProps {
  style: "simple" | "cross" | "obelisk" | "ornate";
  ready: boolean;
  weathering: Weathering;
  children: React.ReactNode;
}

// Shapes grow to fit their text (a minimum width, wrapping past a maximum)
// instead of truncating long company names.
function TombstoneShape({ style, ready, weathering, children }: TombstoneShapeProps) {
  const baseStyle: React.CSSProperties = {
    background: ready
      ? "linear-gradient(to bottom, #2a2a4e, #1a1a3e)"
      : "linear-gradient(to bottom, #2a2a3e, #1a1a2a)",
    border: `2px solid ${ready ? "#9b6dff88" : "#3a3a5e"}`,
    boxShadow: ready
      ? "0 0 15px #9b6dff44, 0 0 30px #9b6dff22, inset 0 0 10px #9b6dff11"
      : "0 4px 12px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.05)",
  };
  const weather = <Weather weathering={weathering} />;

  if (style === "simple") {
    return (
      <div
        className="relative min-w-24 max-w-44 flex flex-col overflow-hidden"
        style={{ ...baseStyle, borderRadius: "50% 50% 4px 4px / 20px 20px 4px 4px" }}
      >
        {weather}
        <div style={{ padding: "12px 4px 8px" }}>{children}</div>
      </div>
    );
  }

  if (style === "cross") {
    // A cross above a stone plaque that carries the text
    return (
      <div className="relative min-w-24 max-w-44 flex flex-col items-center">
        <div className="relative w-16 h-16" aria-hidden="true">
          <div
            className="absolute left-1/2 -translate-x-1/2 top-0"
            style={{ ...baseStyle, width: "18px", height: "64px", borderRadius: "3px 3px 0 0" }}
          />
          <div
            className="absolute left-1/2 -translate-x-1/2"
            style={{ ...baseStyle, top: "14px", width: "56px", height: "16px", borderRadius: "2px" }}
          />
        </div>
        <div
          className="relative w-full -mt-0.5 overflow-hidden"
          style={{ ...baseStyle, borderRadius: "4px", padding: "8px 4px" }}
        >
          {weather}
          {children}
        </div>
      </div>
    );
  }

  if (style === "obelisk") {
    return (
      <div className="relative min-w-24 max-w-44 flex flex-col items-center">
        <div
          aria-hidden="true"
          style={{
            ...baseStyle,
            width: "12px",
            height: "20px",
            borderRadius: "50% 50% 0 0",
            marginBottom: "-2px",
          }}
        />
        <div
          aria-hidden="true"
          style={{
            ...baseStyle,
            width: "56px",
            height: "30px",
            clipPath: "polygon(10% 100%, 0% 0%, 100% 0%, 90% 100%)",
            borderRadius: 0,
            border: "none",
          }}
        />
        <div
          className="relative w-full flex items-center justify-center overflow-hidden"
          style={{ ...baseStyle, minHeight: "80px", borderRadius: "0 0 2px 2px" }}
        >
          {weather}
          <div className="text-center px-1">{children}</div>
        </div>
      </div>
    );
  }

  // ornate
  return (
    <div
      className="relative min-w-28 max-w-44 flex flex-col"
      style={{
        ...baseStyle,
        borderRadius: "50% 50% 4px 4px / 24px 24px 4px 4px",
        borderWidth: "2px",
        borderStyle: "double",
      }}
    >
      <div className="absolute inset-0 overflow-hidden" style={{ borderRadius: "inherit" }}>
        {weather}
      </div>
      <div
        className={`absolute -top-2 left-1/2 -translate-x-1/2 text-sm ${ready ? "text-grave-glow" : "text-grave-dim"}`}
        aria-hidden="true"
      >
        ✦
      </div>
      <div
        className={`absolute top-8 -left-1 text-xs ${ready ? "text-grave-glow" : "text-grave-dim"}`}
        aria-hidden="true"
      >
        ❧
      </div>
      <div
        className={`absolute top-8 -right-1 text-xs ${ready ? "text-grave-glow" : "text-grave-dim"}`}
        aria-hidden="true"
      >
        ❧
      </div>
      <div style={{ padding: "16px 6px 10px" }}>{children}</div>
    </div>
  );
}

/**
 * Age marks on the stone, kept to the edges so text stays readable:
 * settled graves are cracked; ancient ones are cracked deeper and mossy.
 */
function Weather({ weathering }: { weathering: Weathering }) {
  if (weathering === "fresh") return null;
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <path
        d="M100 8 L88 16 L91 24 L80 33"
        stroke="#0b0b14"
        strokeWidth={weathering === "ancient" ? 1.6 : 1}
        fill="none"
        opacity="0.8"
        vectorEffect="non-scaling-stroke"
      />
      {weathering === "ancient" && (
        <>
          <path
            d="M0 70 L9 76 L6 84 L14 92"
            stroke="#0b0b14"
            strokeWidth="1.4"
            fill="none"
            opacity="0.75"
            vectorEffect="non-scaling-stroke"
          />
          {/* Moss creeping up from the base and over a shoulder */}
          <ellipse cx="18" cy="102" rx="26" ry="9" fill="#2d5a3d" opacity="0.55" />
          <ellipse cx="80" cy="103" rx="24" ry="7" fill="#2d5a3d" opacity="0.45" />
          <ellipse cx="4" cy="22" rx="8" ry="12" fill="#2d5a3d" opacity="0.35" />
        </>
      )}
    </svg>
  );
}

export function GhostFigure({
  application,
  ghostThresholdDays,
  now,
  onClick,
}: {
  application: Application;
  ghostThresholdDays: number;
  /** The clock to count silence by: the scene's, or the end of a past day */
  now: number;
  onClick: () => void;
}) {
  const daysSilent = daysSince(application.lastUpdated, now);
  // Fades the longer it is silent; red eyes at twice the ghost threshold
  const { opacity, redEyes } = ghostPresence(daysSilent, ghostThresholdDays);

  return (
    <button
      onClick={onClick}
      className="relative group animate-ghost-float cursor-pointer transition-opacity duration-200 hover:opacity-90 focus-visible:opacity-90"
      aria-label={`Ghost: ${application.role} at ${application.company}, silent ${daysSilent} days`}
    >
      <div className="text-center">
        {/* Ghost SVG; a long-overdue ghost glitches in and out */}
        <div className={`relative mx-auto w-16 h-20 ${redEyes ? "animate-phase" : ""}`}>
          <svg
            viewBox="0 0 64 80"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full"
            aria-hidden="true"
            style={{ opacity }}
          >
            <defs>
              <radialGradient id={`ghost-glow-${application.id}`} cx="50%" cy="40%" r="50%">
                <stop offset="0%" stopColor="#c8d8f0" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#8898b8" stopOpacity="0.5" />
              </radialGradient>
            </defs>
            {/* Ghost body */}
            <path
              d="M32 4C18 4 10 16 10 28V72L18 64L26 72L32 64L38 72L46 64L54 72V28C54 16 46 4 32 4Z"
              fill={`url(#ghost-glow-${application.id})`}
              opacity="0.85"
            />
            {/* Eyes: hollow, or burning red when long overdue */}
            <ellipse
              cx="24"
              cy="30"
              rx="4"
              ry="5"
              fill={redEyes ? "#ff2a1a" : "#1a1a2e"}
              opacity={redEyes ? 1 : 0.8}
              style={redEyes ? { filter: "drop-shadow(0 0 3px #ff2a1a)" } : undefined}
            />
            <ellipse
              cx="40"
              cy="30"
              rx="4"
              ry="5"
              fill={redEyes ? "#ff2a1a" : "#1a1a2e"}
              opacity={redEyes ? 1 : 0.8}
              style={redEyes ? { filter: "drop-shadow(0 0 3px #ff2a1a)" } : undefined}
            />
            {/* Mouth: an open wail */}
            <ellipse cx="32" cy="44" rx="3.5" ry={redEyes ? 6 : 4} fill="#1a1a2e" opacity="0.7" />
            {/* Eye shine */}
            {!redEyes && (
              <>
                <circle cx="25.5" cy="28.5" r="1.5" fill="white" opacity="0.6" />
                <circle cx="41.5" cy="28.5" r="1.5" fill="white" opacity="0.6" />
              </>
            )}
          </svg>
        </div>

        <div className="min-w-0 max-w-32 mx-auto break-words">
          <div className="text-xs font-spooky tracking-wide mt-1 text-grave-ghost">
            {application.company}
          </div>
          <div className="text-xs italic text-grave-subtle">{application.role}</div>
          <div className="text-xs mt-0.5 text-grave-subtle">👻 {daysSilent}d silent</div>
        </div>
      </div>
    </button>
  );
}
