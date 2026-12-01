"use client";

import { useState } from "react";
import type { Application } from "@/lib/types";
import {
  daysSince,
  formatLocalDate,
  isReadyToResurrect,
  STAGE_TO_TOMBSTONE,
} from "@/lib/types";

/** Screen-reader label in the spooky-ui.md format (costume-polish Requirement 4) */
export function tombstoneAriaLabel(app: Application): string {
  const verb = app.status === "Ghosted" ? "ghosted" : "rejected";
  const datePart = app.dateOfDeath ? `, ${verb} ${formatLocalDate(app.dateOfDeath)}` : "";
  const readyPart = isReadyToResurrect(app) ? ", ready to resurrect" : "";
  return `Grave: ${app.role} at ${app.company}${datePart}${readyPart}`;
}

interface TombstoneProps {
  application: Application;
  onClick: () => void;
}

export function Tombstone({ application, onClick }: TombstoneProps) {
  const style = application.stageOfDeath
    ? STAGE_TO_TOMBSTONE[application.stageOfDeath]
    : "simple";
  const ready = isReadyToResurrect(application);

  return (
    <button
      onClick={onClick}
      className={`
        relative group cursor-pointer transition-transform duration-200
        hover:scale-105 focus-visible:scale-105
        ${ready ? "animate-grave-glow" : ""}
      `}
      aria-label={tombstoneAriaLabel(application)}
    >
      <TombstoneShape style={style} ready={ready}>
        {/* Tombstone text: only fog and label reach 4.5:1 on the stone */}
        <div className="text-center px-2 py-1 break-words">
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
              &ldquo;{application.autopsy.epitaph}&rdquo;
            </div>
          )}
        </div>
      </TombstoneShape>

      {/* Resurrection indicator; the button's label already says so */}
      {ready && (
        <div
          className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-spooky text-grave-glow"
          aria-hidden="true"
        >
          ✦ Rise ✦
        </div>
      )}
    </button>
  );
}

interface TombstoneShapeProps {
  style: "simple" | "cross" | "obelisk" | "ornate";
  ready: boolean;
  children: React.ReactNode;
}

// Shapes grow to fit their text (a minimum width, wrapping past a maximum)
// instead of truncating long company names.
function TombstoneShape({ style, ready, children }: TombstoneShapeProps) {
  const baseStyle: React.CSSProperties = {
    background: ready
      ? "linear-gradient(to bottom, #2a2a4e, #1a1a3e)"
      : "linear-gradient(to bottom, #2a2a3e, #1a1a2a)",
    border: `2px solid ${ready ? "#9b6dff88" : "#3a3a5e"}`,
    boxShadow: ready
      ? "0 0 15px #9b6dff44, 0 0 30px #9b6dff22, inset 0 0 10px #9b6dff11"
      : "0 4px 12px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.05)",
  };

  if (style === "simple") {
    return (
      <div
        className="relative min-w-24 max-w-44 flex flex-col"
        style={{ ...baseStyle, borderRadius: "50% 50% 4px 4px / 20px 20px 4px 4px" }}
      >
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
          className="w-full -mt-0.5"
          style={{ ...baseStyle, borderRadius: "4px", padding: "8px 4px" }}
        >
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
          className="w-full flex items-center justify-center"
          style={{ ...baseStyle, minHeight: "80px", borderRadius: "0 0 2px 2px" }}
        >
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

export function GhostFigure({
  application,
  onClick,
}: {
  application: Application;
  onClick: () => void;
}) {
  // Read the clock once per mount: calling Date.now() during render is impure
  const [daysSilent] = useState(() => daysSince(application.lastUpdated));

  return (
    <button
      onClick={onClick}
      className="relative group animate-ghost-float cursor-pointer transition-opacity duration-200 hover:opacity-90 focus-visible:opacity-90"
      aria-label={`Ghost: ${application.role} at ${application.company}, silent ${daysSilent} days`}
    >
      <div className="text-center">
        {/* Ghost SVG */}
        <div className="relative mx-auto w-16 h-20">
          <svg
            viewBox="0 0 64 80"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full"
            aria-hidden="true"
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
            {/* Eyes */}
            <ellipse cx="24" cy="30" rx="4" ry="5" fill="#1a1a2e" opacity="0.8" />
            <ellipse cx="40" cy="30" rx="4" ry="5" fill="#1a1a2e" opacity="0.8" />
            {/* Eye shine */}
            <circle cx="25.5" cy="28.5" r="1.5" fill="white" opacity="0.6" />
            <circle cx="41.5" cy="28.5" r="1.5" fill="white" opacity="0.6" />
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
