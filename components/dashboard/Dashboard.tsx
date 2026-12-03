"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Application, SavedVerdict } from "@/lib/types";
import { drawYearCard, STAGE_PHRASE } from "@/lib/shareCard";
import { canSpeak, speakLines, verdictScript } from "@/lib/speech";
import { buildResurrectionCalendar, icsTimestamp, upcomingRisings } from "@/lib/calendar";
import { saveFile } from "@/lib/backup";
import {
  buildVerdictCases,
  computeDashboardStats,
  computeYearInTheGrave,
  defaultWrappedYear,
  formatLocalDate,
  getLocalDateString,
  isReadyToResurrect,
  MIN_VERDICT_CASES,
  wrappedYears,
} from "@/lib/types";
import { Flatline } from "@/components/ui/Flatline";

interface DashboardProps {
  applications: Application[];
  /** The coroner's last verdict across the autopsies, if one was asked for */
  verdict?: SavedVerdict;
  /** Asks the coroner for a new verdict and saves it; throws a user-facing message on failure */
  onRequestVerdict: () => Promise<void>;
}

export function Dashboard({ applications, verdict, onRequestVerdict }: DashboardProps) {
  const {
    totalGraves,
    rejected,
    ghosted,
    readyToResurrect,
    risen,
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
    { label: "Risen", value: risen, className: "text-grave-lift", icon: "🧟" },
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
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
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

      <VerdictPanel
        examined={buildVerdictCases(applications).length}
        verdict={verdict}
        onRequestVerdict={onRequestVerdict}
      />

      <YearPanel applications={applications} verdictPattern={verdict?.pattern} />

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
                  className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-grave-accent to-grave-glow"
                  style={{ width: `${(count / totalGraves) * 100}%` }}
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
                <span className="flex-shrink-0 text-grave-blood" aria-hidden="true">
                  ⚔
                </span>
                <span className="flex-1 italic">{wound}</span>
                <span className="flex-shrink-0 text-grave-muted">×{count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <RemindersPanel applications={applications} />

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

/** Every resurrection date still to come, as a calendar file with a 9 a.m. reminder on each */
function RemindersPanel({ applications }: { applications: Application[] }) {
  const [today] = useState(getLocalDateString);
  const graves = upcomingRisings(applications, today);
  if (graves.length === 0) return null;

  function save() {
    const ics = buildResurrectionCalendar(graves, icsTimestamp(new Date().toISOString()));
    saveFile(new Blob([ics], { type: "text/calendar;charset=utf-8" }), "graveyard-shift-resurrections.ics");
  }

  return (
    <section aria-label="Resurrection reminders">
      <h3 className="text-xs font-spooky tracking-widest uppercase mb-2 text-grave-glow">
        Resurrection Reminders
      </h3>
      <p className="text-xs text-grave-muted">
        {graves.length === 1 ? "One grave" : `${graves.length} graves`} can rise again on a known date, the
        next on {formatLocalDate(graves[0].resurrectionDate!)}. Add {graves.length === 1 ? "it" : "them"} to
        your calendar and you&apos;ll be reminded at 9 in the morning on the day.
      </p>
      <button
        type="button"
        onClick={save}
        className="mt-3 px-4 py-2 text-sm rounded transition-all hover:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-lift"
        style={{ border: "1px solid rgba(124,92,191,0.5)" }}
      >
        📅 Add {graves.length === 1 ? "it" : `all ${graves.length}`} to my calendar
      </button>
    </section>
  );
}

/**
 * Graveyard Wrapped: the year in numbers, and a portrait card to share.
 * The card is drawn in the browser only when asked for.
 */
function YearPanel({ applications, verdictPattern }: { applications: Application[]; verdictPattern?: string }) {
  const [year, setYear] = useState(() => defaultWrappedYear(applications, getLocalDateString()));
  const [now] = useState(() => Date.now());
  const yearSelectId = useId();
  const years = wrappedYears(applications);
  const [card, setCard] = useState<{ url: string; png: Blob } | null>(null);
  const [making, setMaking] = useState(false);
  const [error, setError] = useState("");
  const summary = computeYearInTheGrave(applications, year, now);

  // Free the previous card's memory when it is replaced, or when the panel closes
  useEffect(() => () => {
    if (card) URL.revokeObjectURL(card.url);
  }, [card]);

  if (summary.applied === 0 && summary.deaths === 0) return null;

  async function make() {
    setMaking(true);
    setError("");
    try {
      const png = await drawYearCard(summary, verdictPattern);
      setCard({ url: URL.createObjectURL(png), png });
    } catch (err) {
      setError(err instanceof Error ? err.message : "The stonemason dropped his chisel. Try again.");
    } finally {
      setMaking(false);
    }
  }

  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const button =
    "px-4 py-2 text-sm rounded transition-all hover:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100";

  return (
    <section aria-label={`Your ${year} in the Graveyard`}>
      <h3 className="text-xs font-spooky tracking-widest uppercase mb-3 text-grave-gold">
        Your {year} in the Graveyard
      </h3>
      <p className="text-sm text-grave-label">
        {plural(summary.applied, "application", "applications")} sent · {summary.deaths} laid to rest ·{" "}
        {summary.risen} rose again · {plural(summary.offers, "offer", "offers")}
      </p>
      {summary.deadliestStage && (
        <p className="text-xs mt-1 text-grave-muted">
          The deadliest stage was {STAGE_PHRASE[summary.deadliestStage.stage]}, with{" "}
          {plural(summary.deadliestStage.count, "death", "deaths")}.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {years.length > 1 && (
          <div className="flex items-center gap-1.5 text-xs text-grave-muted">
            <label htmlFor={yearSelectId}>Year</label>
            <select
              id={yearSelectId}
              value={year}
              onChange={(e) => {
                setYear(Number(e.target.value));
                setCard(null);
                setError("");
              }}
              className="px-1.5 py-1 text-xs rounded bg-grave-bg border border-white/10 text-grave-label focus:outline-none focus-visible:ring-2 focus-visible:ring-grave-glow"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        )}
        <button
          type="button"
          onClick={make}
          disabled={making}
          className={`${button} font-spooky tracking-wide text-grave-gold`}
          style={{ background: "rgba(200,168,75,0.12)", border: "1px solid rgba(200,168,75,0.5)" }}
        >
          {making ? "⏳ Gathering the year…" : card ? "↻ Make it again" : `🎁 Make my ${year} card`}
        </button>
        {card && (
          <button
            type="button"
            onClick={() => saveFile(card.png, `graveyard-shift-${year}.png`)}
            className={`${button} text-grave-label`}
            style={{ border: "1px solid rgba(255,255,255,0.15)" }}
          >
            🖼 Save image
          </button>
        )}
      </div>
      {card && (
        // A blob: URL drawn in this browser, which next/image can't optimise
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={card.url}
          alt={`My ${year} in the Graveyard: ${summary.applied} applications sent, ${summary.deaths} laid to rest, ${summary.risen} rose again, ${summary.offers} offers.`}
          className="mt-4 w-full max-w-sm rounded border border-white/10"
        />
      )}
      {error && (
        <p className="mt-3 text-sm text-grave-rise" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

/**
 * The coroner's verdict: one reading across every autopsy, naming what keeps
 * killing the applications. Asked for on demand, because it calls the AI.
 */
function VerdictPanel({
  examined,
  verdict,
  onRequestVerdict,
}: {
  examined: number;
  verdict?: SavedVerdict;
  onRequestVerdict: () => Promise<void>;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const enough = examined >= MIN_VERDICT_CASES;
  // The coroner reading his verdict aloud (the browser's own speech)
  const [speechOk] = useState(canSpeak);
  const [reading, setReading] = useState(false);
  const stopReading = useRef<(() => void) | null>(null);
  useEffect(() => () => stopReading.current?.(), []); // leaving the dashboard silences him

  function toggleReading(saved: SavedVerdict) {
    if (reading) {
      stopReading.current?.();
      return;
    }
    setReading(true);
    stopReading.current = speakLines(verdictScript(saved, saved.basedOn), () => setReading(false));
  }
  const stale = verdict !== undefined && verdict.basedOn !== examined;

  async function ask() {
    setLoading(true);
    setError("");
    try {
      await onRequestVerdict();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The coroner's quill ran dry. Try again.");
    } finally {
      setLoading(false);
    }
  }

  const askButton = (label: string) => (
    <button
      type="button"
      onClick={ask}
      disabled={loading}
      className="px-4 py-2 text-sm font-spooky tracking-wide rounded transition-all hover:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 text-grave-lift"
      style={{ background: "rgba(124,92,191,0.2)", border: "1px solid rgba(124,92,191,0.5)" }}
    >
      {loading ? "⏳ The coroner weighs the evidence…" : label}
    </button>
  );

  return (
    <section aria-label="The coroner's verdict">
      <h3 className="text-xs font-spooky tracking-widest uppercase mb-3 text-grave-gold">
        The Coroner&apos;s Verdict
      </h3>

      {!enough && !verdict && (
        <p className="text-xs italic text-grave-muted">
          The coroner needs at least {MIN_VERDICT_CASES} autopsies before he can see a pattern.
          {examined === 1 ? " One is on file." : " None are on file yet."}
        </p>
      )}

      {enough && !verdict && (
        <div className="text-center py-2">
          <p className="text-xs mb-3 text-grave-muted">
            {examined} autopsies are on file. The coroner can read them together and name what keeps
            killing your applications.
          </p>
          {askButton("⚖ Ask for the verdict")}
        </div>
      )}

      {verdict && (
        <div className="coroner-paper rounded-lg p-5 font-mono text-sm leading-relaxed" style={{ color: "#1a1008" }}>
          <div className="text-xs tracking-widest uppercase opacity-70 text-center">
            Verdict of the coroner — {verdict.basedOn} cases
          </div>
          <p className="mt-2 text-base font-bold text-center" style={{ color: "#3a2008" }}>
            {verdict.pattern}
          </p>
          <p className="mt-3">{verdict.verdict}</p>
          <ol className="mt-3 space-y-2 list-none">
            {verdict.advice.map((step, i) => (
              <li key={i} className="flex gap-2">
                <span
                  className="font-bold w-5 h-5 flex items-center justify-center rounded-full text-xs flex-shrink-0"
                  style={{ background: "rgba(45,90,61,0.2)", border: "1px solid rgba(45,90,61,0.4)", color: "#2d5a3d" }}
                >
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <div className="mt-4 text-right text-xs opacity-70 italic">
            — Dr. C. Grimsby, {formatLocalDate(getLocalDateString(new Date(verdict.at)))}
          </div>
        </div>
      )}

      {verdict && enough && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
          {stale && (
            <span className="text-xs text-grave-gold">
              {examined} autopsies are on file now, not {verdict.basedOn}.
            </span>
          )}
          {speechOk && (
            <button
              type="button"
              onClick={() => toggleReading(verdict)}
              aria-pressed={reading}
              className="px-4 py-2 text-sm rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-gold"
              style={{ border: "1px solid rgba(200,168,75,0.45)" }}
            >
              {reading ? "■ Stop reading" : "🗣 Hear the verdict"}
            </button>
          )}
          {askButton(stale ? "⚖ Reconsider the verdict" : "⚖ Ask again")}
        </div>
      )}

      {loading && <Flatline />}

      {error && (
        <p
          className="mt-3 p-3 rounded text-sm text-grave-rise"
          style={{ background: "rgba(139,26,26,0.15)", border: "1px solid rgba(139,26,26,0.4)" }}
          role="alert"
        >
          {error}
        </p>
      )}
    </section>
  );
}
