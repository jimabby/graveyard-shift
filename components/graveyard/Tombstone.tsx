"use client";

import { useState } from "react";
import type { Application } from "@/lib/types";
import { isReadyToResurrect, STAGE_TO_TOMBSTONE } from "@/lib/types";

interface TombstoneProps {
  application: Application;
  onClick: () => void;
}

export function Tombstone({ application, onClick }: TombstoneProps) {
  const style = application.stageOfDeath
    ? STAGE_TO_TOMBSTONE[application.stageOfDeath]
    : "simple";
  const ready = isReadyToResurrect(application);
  const [daysSilent] = useState(
    () =>
      Math.floor(
        (Date.now() - new Date(application.lastUpdated).getTime()) / 86400000
      )
  );

  return (
    <button
      onClick={onClick}
      className={`
        relative group cursor-pointer transition-transform duration-200
        hover:scale-105 focus-visible:scale-105
        ${ready ? "animate-grave-glow" : ""}
      `}
      aria-label={`${application.company} — ${application.role}. Click to view autopsy.`}
    >
      <TombstoneShape style={style} ready={ready}>
        <div className="text-center px-2 py-1">
          <div
            className="text-xs font-spooky tracking-wide truncate"
            style={{ color: "#c8c8d8" }}
          >
            {application.company}
          </div>
          <div
            className="text-xs mt-0.5 italic truncate"
            style={{ color: "#9898a8", fontSize: "10px" }}
          >
            {application.role}
          </div>
          {application.dateOfDeath && (
            <div
              className="text-xs mt-1"
              style={{ color: "#6868788", fontSize: "9px" }}
            >
              †{" "}
              {new Date(application.dateOfDeath).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </div>
          )}
          {application.autopsy?.epitaph && (
            <div
              className="text-xs mt-1 italic leading-tight"
              style={{
                color: "#a8a8b8",
                fontSize: "9px",
                fontFamily: "'IM Fell English', Georgia, serif",
              }}
            >
              &ldquo;{application.autopsy.epitaph}&rdquo;
            </div>
          )}
        </div>
      </TombstoneShape>

      {/* Resurrection glow indicator */}
      {ready && (
        <div
          className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-spooky"
          style={{ color: "#9b6dff" }}
          aria-label="Ready to resurrect"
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

function TombstoneShape({ style, ready, children }: TombstoneShapeProps) {
  const baseStyle: React.CSSProperties = {
    background: ready
      ? "linear-gradient(to bottom, #2a2a4e, #1a1a3e)"
      : "linear-gradient(to bottom, #2a2a3e, #1a1a2a)",
    border: `2px solid ${ready ? "#9b6dff88" : "#3a3a5e"}`,
    color: "#c8c8d8",
    boxShadow: ready
      ? "0 0 15px #9b6dff44, 0 0 30px #9b6dff22, inset 0 0 10px #9b6dff11"
      : "0 4px 12px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.05)",
  };

  if (style === "simple") {
    return (
      <div
        className="relative w-24 flex flex-col"
        style={{ ...baseStyle, borderRadius: "50% 50% 4px 4px / 20px 20px 4px 4px" }}
      >
        <div style={{ padding: "12px 4px 8px" }}>{children}</div>
      </div>
    );
  }

  if (style === "cross") {
    return (
      <div className="relative w-24" style={{ height: "120px" }}>
        {/* Vertical bar */}
        <div
          className="absolute left-1/2 -translate-x-1/2 top-0"
          style={{
            ...baseStyle,
            width: "36px",
            height: "120px",
            borderRadius: "4px 4px 2px 2px",
          }}
        />
        {/* Horizontal bar */}
        <div
          className="absolute top-6 left-1/2 -translate-x-1/2"
          style={{
            ...baseStyle,
            width: "72px",
            height: "24px",
            borderRadius: "2px",
          }}
        />
        {/* Text overlay */}
        <div
          className="absolute bottom-2 left-1/2 -translate-x-1/2 w-20 text-center"
          style={{ zIndex: 1 }}
        >
          <div className="text-xs font-spooky truncate" style={{ color: "#c8c8d8", fontSize: "9px" }}>
            {children}
          </div>
        </div>
      </div>
    );
  }

  if (style === "obelisk") {
    return (
      <div
        className="relative w-20 flex flex-col items-center"
        style={{ height: "130px" }}
      >
        <div
          style={{
            ...baseStyle,
            width: "12px",
            height: "20px",
            borderRadius: "50% 50% 0 0",
            marginBottom: "-2px",
          }}
        />
        <div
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
          style={{
            ...baseStyle,
            width: "72px",
            flex: 1,
            borderRadius: "0 0 2px 2px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div className="text-center px-1">{children}</div>
        </div>
      </div>
    );
  }

  // ornate
  return (
    <div
      className="relative w-28 flex flex-col"
      style={{
        ...baseStyle,
        borderRadius: "50% 50% 4px 4px / 24px 24px 4px 4px",
        borderWidth: "2px",
        borderStyle: "double",
      }}
    >
      {/* Ornate top decoration */}
      <div
        className="absolute -top-2 left-1/2 -translate-x-1/2 text-sm"
        style={{ color: ready ? "#9b6dff" : "#6a6a8e" }}
        aria-hidden="true"
      >
        ✦
      </div>
      {/* Side decorations */}
      <div
        className="absolute top-8 -left-1 text-xs"
        style={{ color: ready ? "#9b6dff88" : "#4a4a6e" }}
        aria-hidden="true"
      >
        ❧
      </div>
      <div
        className="absolute top-8 -right-1 text-xs"
        style={{ color: ready ? "#9b6dff88" : "#4a4a6e" }}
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
  const daysSilent = Math.floor(
    (Date.now() - new Date(application.lastUpdated).getTime()) / 86400000
  );

  return (
    <button
      onClick={onClick}
      className="relative group animate-ghost-float cursor-pointer transition-opacity duration-200 hover:opacity-90 focus-visible:opacity-90"
      aria-label={`${application.company} ghost — ${application.role}. Click to view options.`}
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

        <div
          className="text-xs font-spooky tracking-wide mt-1 truncate max-w-20"
          style={{ color: "#a8b8d8" }}
        >
          {application.company}
        </div>
        <div
          className="text-xs italic truncate max-w-20"
          style={{ color: "#7888a8", fontSize: "9px" }}
        >
          {application.role}
        </div>
        <div
          className="text-xs mt-0.5"
          style={{ color: "#6878988", fontSize: "9px" }}
        >
          👻 {daysSilent}d silent
        </div>
      </div>
    </button>
  );
}
