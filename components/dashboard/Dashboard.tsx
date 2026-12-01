"use client";

import type { Application } from "@/lib/types";
import { computeDashboardStats, isReadyToResurrect } from "@/lib/types";

interface DashboardProps {
  applications: Application[];
}

export function Dashboard({ applications }: DashboardProps) {
  const {
    totalGraves,
    rejected,
    ghosted,
    readyToResurrect,
    byStage,
    topFatalWounds,
    upcomingResurrections,
  } = computeDashboardStats(applications);

  if (totalGraves === 0) return null;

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
            value: totalGraves,
            color: "#7c5cbf",
            icon: "🪦",
          },
          {
            label: "Rejected",
            value: rejected,
            color: "#e06060",
            icon: "✗",
          },
          {
            label: "Ghosted",
            value: ghosted,
            color: "#a8b8d8",
            icon: "👻",
          },
          {
            label: "Ready to Rise",
            value: readyToResurrect,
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
                    width: `${(count / totalGraves) * 100}%`,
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
          {totalGraves} grave{totalGraves !== 1 ? "s" : ""} total
        </p>
      </div>

      {/* Top fatal wounds */}
      {topFatalWounds.length > 0 && (
        <div>
          <h3
            className="text-xs font-spooky tracking-widest uppercase mb-3"
            style={{ color: "#8b4040" }}
          >
            Most Common Fatal Wounds
          </h3>
          <ul className="space-y-1.5">
            {topFatalWounds.map(({ wound, count }, i) => (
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
      {upcomingResurrections.length > 0 && (
        <div>
          <h3
            className="text-xs font-spooky tracking-widest uppercase mb-3"
            style={{ color: "#9b6dff" }}
          >
            Upcoming Resurrections
          </h3>
          <ul className="space-y-2">
            {upcomingResurrections.map((a) => {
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
