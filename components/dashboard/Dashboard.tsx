"use client";

import type { Application } from "@/lib/types";
import {
  computeDashboardStats,
  formatLocalDate,
  isReadyToResurrect,
} from "@/lib/types";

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

  if (totalGraves === 0) {
    return (
      <p className="text-center text-sm italic py-10 text-grave-muted">
        The coroner&apos;s ledger is empty. Once an application is laid to rest,
        its cause of death will be recorded here.
      </p>
    );
  }

  const summary = [
    { label: "Graves", value: totalGraves, className: "text-grave-glow", icon: "🪦" },
    { label: "Rejected", value: rejected, className: "text-grave-reject", icon: "✗" },
    { label: "Ghosted", value: ghosted, className: "text-grave-ghost", icon: "👻" },
    { label: "Ready to Rise", value: readyToResurrect, className: "text-grave-glow", icon: "☽" },
  ];

  return (
    <div
      className="p-5 rounded-lg space-y-6"
      style={{
        background: "rgba(255,255,255,0.02)",
        border: "1px solid rgba(255,255,255,0.06)",
      }}
      aria-label="Coroner's dashboard"
    >
      <h2 className="text-center text-lg font-spooky tracking-wide text-grave-gold">
        ✦ Coroner&apos;s Dashboard ✦
      </h2>

      {/* Summary row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {summary.map((item) => (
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
            <div className={`text-2xl font-spooky ${item.className}`}>{item.value}</div>
            <div className="text-xs mt-0.5 text-grave-muted">{item.label}</div>
          </div>
        ))}
      </div>

      {/* Deaths by stage */}
      <div>
        <h3 className="text-xs font-spooky tracking-widest uppercase mb-3 text-grave-glow">
          Deaths by Stage
        </h3>
        <div className="space-y-2">
          {Object.entries(byStage).map(([stage, count]) => (
            <div key={stage} className="flex items-center gap-3">
              <span className="text-xs w-36 flex-shrink-0 text-grave-label">{stage}</span>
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
                    background: "linear-gradient(to right, #7c5cbf, #9b6dff)",
                  }}
                  role="presentation"
                />
              </div>
              <span className="text-xs w-6 text-right text-grave-muted">{count}</span>
            </div>
          ))}
        </div>
        <p className="text-xs mt-1 text-grave-muted">
          {totalGraves} grave{totalGraves !== 1 ? "s" : ""} total
        </p>
      </div>

      {/* Top fatal wounds */}
      {topFatalWounds.length > 0 && (
        <div>
          <h3 className="text-xs font-spooky tracking-widest uppercase mb-3 text-grave-rise">
            Most Common Fatal Wounds
          </h3>
          <ul className="space-y-1.5">
            {topFatalWounds.map(({ wound, count }, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-grave-label">
                <span style={{ color: "#6a2020", flexShrink: 0 }} aria-hidden="true">
                  ⚔
                </span>
                <span className="flex-1 italic">{wound}</span>
                <span className="flex-shrink-0 text-grave-muted">×{count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Upcoming resurrections */}
      {upcomingResurrections.length > 0 && (
        <div>
          <h3 className="text-xs font-spooky tracking-widest uppercase mb-3 text-grave-glow">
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
                  <span className="text-grave-label">
                    {a.company} — {a.role}
                  </span>
                  <span className={rdy ? "text-grave-glow font-bold" : "text-grave-muted"}>
                    {rdy
                      ? "✦ Ready!"
                      : formatLocalDate(a.resurrectionDate!, {
                          month: "short",
                          day: "numeric",
                        })}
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
