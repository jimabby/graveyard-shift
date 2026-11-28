"use client";

import type { Application } from "@/lib/types";
import { isReadyToResurrect } from "@/lib/types";

interface DashboardProps {
  applications: Application[];
}

export function Dashboard({ applications }: DashboardProps) {
  const graves = applications.filter(
    (a) => a.status === "Rejected" || a.status === "Ghosted"
  );
  const rejected = applications.filter((a) => a.status === "Rejected");
  const ghosted = applications.filter((a) => a.status === "Ghosted");

  // Deaths by stage
  const byStage: Record<string, number> = {};
  for (const a of graves) {
    const s = a.stageOfDeath ?? "Unknown";
    byStage[s] = (byStage[s] ?? 0) + 1;
  }

  // Most common fatal wounds
  const woundCounts: Record<string, number> = {};
  for (const a of graves) {
    if (a.autopsy?.fatalWound) {
      const wound = a.autopsy.fatalWound.slice(0, 60);
      woundCounts[wound] = (woundCounts[wound] ?? 0) + 1;
    }
  }
  const topWounds = Object.entries(woundCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  // Upcoming resurrections
  const upcoming = applications
    .filter(
      (a) =>
        (a.status === "Rejected" || a.status === "Ghosted") &&
        a.resurrectionDate
    )
    .sort((a, b) =>
      (a.resurrectionDate ?? "").localeCompare(b.resurrectionDate ?? "")
    )
    .slice(0, 5);

  const readyNow = upcoming.filter(isReadyToResurrect);

  if (graves.length === 0) return null;

  return (
    <div
      className="p-5 rounded-lg space-y-6"
      style={{
        background: "rgba(255,255,255,0.02)",
        border: "1px solid rgba(255,255,255,0.06)",
      }}
      aria-label="Coroner's dashboard"
    >
      <h2
        className="text-center text-lg font-spooky tracking-wide"
        style={{ color: "#c8a84b" }}
      >
        ✦ Coroner&apos;s Dashboard ✦
      </h2>

      {/* Summary row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          {
            label: "Graves",
            value: graves.length,
            color: "#7c5cbf",
            icon: "🪦",
          },
          {
            label: "Rejected",
            value: rejected.length,
            color: "#e06060",
            icon: "✗",
          },
          {
            label: "Ghosted",
            value: ghosted.length,
            color: "#a8b8d8",
            icon: "👻",
          },
          {
            label: "Ready to Rise",
            value: readyNow.length,
            color: "#9b6dff",
            icon: "☽",
          },
        ].map((item) => (
          <div
            key={item.label}
            className="text-center p-3 rounded"
            style={{
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            <div className="text-xl" aria-hidden="true">
              {item.icon}
            </div>
            <div
              className="text-2xl font-spooky"
              style={{ color: item.color }}
            >
              {item.value}
            </div>
            <div className="text-xs mt-0.5" style={{ color: "#6868888" }}>
              {item.label}
            </div>
          </div>
        ))}
      </div>

      {/* Deaths by stage */}
      <div>
        <h3
          className="text-xs font-spooky tracking-widest uppercase mb-3"
          style={{ color: "#7c5cbf" }}
        >
          Deaths by Stage
        </h3>
        <div className="space-y-2">
          {Object.entries(byStage).map(([stage, count]) => (
            <div key={stage} className="flex items-center gap-3">
              <span
                className="text-xs w-36 flex-shrink-0"
                style={{ color: "#9898b8" }}
              >
                {stage}
              </span>
              <div
                className="flex-1 rounded-full overflow-hidden"
                style={{
                  height: "6px",
                  background: "rgba(255,255,255,0.05)",
                }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${(count / graves.length) * 100}%`,
                    background:
                      "linear-gradient(to right, #7c5cbf, #9b6dff)",
                  }}
                  role="presentation"
                />
              </div>
              <span className="text-xs w-6 text-right" style={{ color: "#7868988" }}>
                {count}
              </span>
            </div>
          ))}
        </div>
        <p className="text-xs mt-1" style={{ color: "#4a4a6a" }}>
          {graves.length} grave{graves.length !== 1 ? "s" : ""} total
        </p>
      </div>

      {/* Top fatal wounds */}
      {topWounds.length > 0 && (
        <div>
          <h3
            className="text-xs font-spooky tracking-widest uppercase mb-3"
            style={{ color: "#8b4040" }}
          >
            Most Common Fatal Wounds
          </h3>
          <ul className="space-y-1.5">
            {topWounds.map(([wound, count], i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-xs"
                style={{ color: "#9898a8" }}
              >
                <span style={{ color: "#6a2020", flexShrink: 0 }}>⚔</span>
                <span className="flex-1 italic">{wound}</span>
                <span className="flex-shrink-0" style={{ color: "#6868888" }}>
                  ×{count}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Upcoming resurrections */}
      {upcoming.length > 0 && (
        <div>
          <h3
            className="text-xs font-spooky tracking-widest uppercase mb-3"
            style={{ color: "#9b6dff" }}
          >
            Upcoming Resurrections
          </h3>
          <ul className="space-y-2">
            {upcoming.map((a) => {
              const rdy = isReadyToResurrect(a);
              return (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span style={{ color: "#9898b8" }}>
                    {a.company} — {a.role}
                  </span>
                  <span
                    style={{
                      color: rdy ? "#9b6dff" : "#6868888",
                      fontWeight: rdy ? "bold" : "normal",
                    }}
                  >
                    {rdy
                      ? "✦ Ready!"
                      : new Date(a.resurrectionDate!).toLocaleDateString(
                          "en-US",
                          { month: "short", day: "numeric" }
                        )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
