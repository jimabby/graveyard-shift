"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import {
  BACKUP_NUDGE_AT,
  addDays,
  computeOmens,
  daysBetween,
  endOfDay,
  formatLocalDate,
  getLocalDateString,
  graveyardAt,
  isGhost,
  isGrave,
  isReadyToResurrect,
  planProgress,
  premonitionFor,
  risenGraveIds,
  unbackedCount,
} from "@/lib/types";
import type { Application, AppSettings, Premonition } from "@/lib/types";
import { playDawn, playDeathKnell, playGhostWail } from "@/lib/sound";
import { downloadBackup } from "@/lib/backup";
import { Tombstone, GhostFigure } from "./Tombstone";
import { MoonAndSky } from "./MoonAndSky";

interface GraveyardSceneProps {
  settings: AppSettings;
  onTombstoneClick: (app: Application) => void;
  onGhostClick: (app: Application) => void;
  onAddNew: () => void;
  onPasteEmail: () => void;
  /** Loads (or resets) the demo graveyard; used by the empty state and banner (task 9.2) */
  onLoadDemo: () => void;
  /** Removes the demo records; used by the demo banner (task 9.2) */
  onClearDemo: () => void;
  /** Starts the coroner's tour (task 11.5) */
  onStartTour: () => void;
  /** Called after the reminder's export, with the highest id now backed up */
  onBackedUp: (maxId: number) => void;
  /** A dialog covers the scene: carving a new epitaph waits until it closes */
  dialogOpen?: boolean;
}

export function GraveyardScene({
  settings,
  onTombstoneClick,
  onGhostClick,
  onAddNew,
  onPasteEmail,
  onLoadDemo,
  onClearDemo,
  onStartTour,
  onBackedUp,
  dialogOpen = false,
}: GraveyardSceneProps) {
  const applications = useLiveQuery(() => db.applications.toArray(), []);
  const [today] = useState(getLocalDateString);
  // The clock this visit judges ghosts by: read once, as Date.now() in render is impure
  const [now] = useState(() => Date.now());
  // Walking through time: the past day the graveyard shows, or null for tonight
  const [pastDay, setPastDay] = useState<string | null>(null);

  // What the scene shows: tonight's graveyard, or the one that stood on the past day
  const viewToday = pastDay ?? today;
  const viewNow = pastDay ? endOfDay(pastDay) : now;
  const shown = applications && pastDay ? graveyardAt(applications, pastDay) : (applications ?? []);
  const threshold = settings.ghostThresholdDays;

  const graves = shown.filter((a) => isGrave(a.status));
  const ghosts = shown.filter((a) => isGhost(a, threshold, viewNow));
  const activeClean = shown.filter((a) => a.status === "Active" && !isGhost(a, threshold, viewNow));
  const offers = shown.filter((a) => a.status === "Offer");

  // Graves that have already risen as a new application stand open and empty
  const risen = risenGraveIds(shown);

  // Tour anchors: the first grave ready to rise takes `ready`; `unexamined` goes to
  // the first other grave with no autopsy
  const readyId = graves.find((g) => isReadyToResurrect(g, viewToday) && !(g.id != null && risen.has(g.id)))?.id;
  const unexaminedId = graves.find((g) => !g.autopsy && (readyId == null || g.id !== readyId))?.id;
  const firstPremonitionId = [...activeClean, ...offers].find((a) => premonitionFor(a, shown))?.id;

  const omens = computeOmens(shown, threshold, viewToday, viewNow);

  // A scene from the past still opens the real, current record
  const current = (app: Application) => applications?.find((a) => a.id === app.id) ?? app;

  // A new grave strikes lightning (and tolls, with sound on); a new ghost wails.
  // Counts seen before are kept in state so the first load stays quiet. They
  // follow the real data, so walking through time stays silent.
  const liveGraves = applications?.filter((a) => isGrave(a.status)).length ?? 0;
  const liveGhosts = applications?.filter((a) => isGhost(a, threshold, now)).length ?? 0;
  const liveOffers = applications?.filter((a) => a.status === "Offer").length ?? 0;
  const [seen, setSeen] = useState<{ graves: number; ghosts: number; offers: number } | null>(null);
  const [strike, setStrike] = useState(0);
  const [wail, setWail] = useState(0);
  const [dawn, setDawn] = useState(0);
  if (
    applications &&
    (seen?.graves !== liveGraves || seen?.ghosts !== liveGhosts || seen?.offers !== liveOffers)
  ) {
    if (seen && liveGraves > seen.graves) setStrike(strike + 1);
    if (seen && liveGhosts > seen.ghosts) setWail(wail + 1);
    // An offer breaks the dawn; not when a batch brings new graves too (the demo, an import)
    if (seen && liveOffers > seen.offers && liveGraves === seen.graves) setDawn(dawn + 1);
    setSeen({ graves: liveGraves, ghosts: liveGhosts, offers: liveOffers });
  }
  useEffect(() => {
    if (strike > 0) playDeathKnell();
  }, [strike]);
  useEffect(() => {
    if (wail > 0) playGhostWail();
  }, [wail]);
  useEffect(() => {
    if (dawn > 0) playDawn();
  }, [dawn]);

  // No landmark roles here: page.tsx's <main> is the main landmark (costume-polish Requirement 5)
  return (
    <div className="relative min-h-screen overflow-hidden">
      <MoonAndSky omens={omens} strike={strike} past={pastDay !== null} dawn={dawn} />

      {/* Content layer */}
      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Title: the moon's colour bleeds into it */}
        <div className="text-center pt-10 pb-4 px-4">
          <div className="relative inline-block">
            <h1
              data-tour="title"
              className="text-[1.7rem] sm:text-4xl md:text-6xl font-spooky tracking-wide sm:tracking-widest whitespace-nowrap text-grave-moon transition-[text-shadow] duration-1000"
              style={{
                textShadow:
                  omens.moon === "blood"
                    ? "0 0 22px #c8302acc, 0 0 4px #5a0e0e, 0 2px 4px rgba(0,0,0,0.8)"
                    : omens.moon === "ominous"
                      ? "0 0 20px #e8a05888, 0 2px 4px rgba(0,0,0,0.8)"
                      : "0 0 20px #f0e8c066, 0 2px 4px rgba(0,0,0,0.8)",
              }}
            >
              ☽ Graveyard Shift ☾
            </h1>
            {/* Under a blood moon the title bleeds */}
            {omens.moon === "blood" && <BloodDrips />}
          </div>
          <p
            className={`text-sm italic text-grave-muted ${omens.moon === "blood" ? "mt-12" : "mt-2"}`}
          >
            Where rejected applications find their rest — and their lessons.
          </p>
        </div>

        {/* Stats bar: as it stood on the day shown */}
        {applications && applications.length > 0 && (
          <StatsBar
            total={shown.length}
            graves={graves.length}
            recentDeaths={omens.recentDeaths}
            ghosts={ghosts.length}
            active={activeClean.length}
            offers={offers.length}
          />
        )}

        {/* Replay the job hunt day by day */}
        {applications && applications.length > 0 && (
          <TimeWalk
            applications={applications}
            today={today}
            pastDay={pastDay}
            setPastDay={setPastDay}
          />
        )}

        {/* The data lives only in this browser: nudge towards a backup */}
        {applications && !pastDay && (
          <BackupReminder
            unbacked={unbackedCount(applications, settings.lastBackupMaxId)}
            onBackedUp={onBackedUp}
          />
        )}

        {/* A demo graveyard is on show: say so, and offer to clear it */}
        {applications && !pastDay && applications.some((a) => a.demo) && (
          <DemoBanner onClearDemo={onClearDemo} onStartTour={onStartTour} />
        )}

        {/* Empty state */}
        {(!applications || applications.length === 0) && (
          <EmptyGraveyard onAddNew={onAddNew} onPasteEmail={onPasteEmail} onLoadDemo={onLoadDemo} />
        )}
        {pastDay && shown.length === 0 && (
          <p className="text-center text-sm italic py-16 text-grave-muted">
            Nothing had been sent yet. The graveyard was only grass and moonlight.
          </p>
        )}

        {/* Ghosts section */}
        {ghosts.length > 0 && (
          <section
            data-tour="ghosts"
            className="px-4 py-6"
            aria-label="Wandering ghosts — applications gone silent"
          >
            <h2 className="text-center text-lg font-spooky mb-6 text-grave-ghost">
              👻 The Wandering
            </h2>
            <p className="text-center text-xs mb-6 text-grave-subtle">
              These applications have gone silent for{" "}
              {settings.ghostThresholdDays}+ days.
            </p>
            <div className="flex flex-wrap justify-center gap-10">
              {ghosts.map((app) => (
                <GhostFigure
                  key={app.id}
                  application={app}
                  ghostThresholdDays={settings.ghostThresholdDays}
                  now={viewNow}
                  onClick={() => onGhostClick(current(app))}
                />
              ))}
            </div>
          </section>
        )}

        {/* Graveyard main scene */}
        {graves.length > 0 && (
          <section
            data-tour="departed"
            className="flex-1 px-4 pb-8 mt-auto"
            aria-label="Tombstones"
          >
            <h2 className="text-center text-lg font-spooky mb-2 text-grave-dim">
              ✦ The Departed ✦
            </h2>
            <div
              className="flex flex-wrap justify-center items-end gap-x-12 gap-y-12 mt-6 pb-4"
              style={{ minHeight: "200px" }}
            >
              {graves.map((app) => (
                <Tombstone
                  key={app.id}
                  application={app}
                  today={viewToday}
                  risen={app.id != null && risen.has(app.id)}
                  carvePaused={dialogOpen}
                  tourAnchor={
                    app.id === readyId ? "ready" : app.id === unexaminedId ? "unexamined" : undefined
                  }
                  onClick={() => onTombstoneClick(current(app))}
                />
              ))}
            </div>
          </section>
        )}

        {/* Active applications list */}
        {(activeClean.length > 0 || offers.length > 0) && (
          <section className="px-4 pb-10" aria-label="Active applications">
            <h2 className="text-center text-lg font-spooky mb-4 text-grave-green">
              ✧ The Living ✧
            </h2>
            <div className="max-w-2xl mx-auto space-y-2">
              {[...activeClean, ...offers].map((app) => (
                <ActiveRow
                  key={app.id}
                  app={app}
                  premonition={premonitionFor(app, shown)}
                  tourAnchor={app.id === firstPremonitionId ? "premonition" : undefined}
                  onClick={() => onTombstoneClick(current(app))}
                />
              ))}
            </div>
          </section>
        )}

        {/* What the haunting means */}
        {applications && applications.length > 0 && <OmensKey onStartTour={onStartTour} />}

        {/* Ground / fence */}
        <div
          className="relative h-24 mt-auto flex-shrink-0"
          aria-hidden="true"
        >
          <FenceRow />
        </div>
      </div>
    </div>
  );
}

/**
 * Walk through time: a slider over every day since the first application.
 * The scene shows the graveyard as it stood that day (graveyardAt), so the
 * moon, fog, graves and ghosts replay the job hunt. Play steps through it in
 * about ten seconds; "Return to tonight" ends the walk.
 */
function TimeWalk({
  applications,
  today,
  pastDay,
  setPastDay,
}: {
  applications: Application[];
  today: string;
  pastDay: string | null;
  setPastDay: Dispatch<SetStateAction<string | null>>;
}) {
  const first = applications.reduce((min, a) => (a.dateApplied < min ? a.dateApplied : min), today);
  const span = daysBetween(first, today);
  const [playing, setPlaying] = useState(false);
  // Reaching tonight ends the replay
  if (playing && pastDay === today) setPlaying(false);

  useEffect(() => {
    if (!playing) return;
    const step = Math.max(1, Math.ceil(span / 90));
    const timer = window.setInterval(() => {
      setPastDay((day) => {
        if (day === null) return day;
        const next = addDays(day, step);
        return next >= today ? today : next;
      });
    }, 110);
    return () => window.clearInterval(timer);
  }, [playing, span, today, setPastDay]);

  if (span < 1) return null;

  const button =
    "text-xs px-3 py-1.5 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow";

  if (pastDay === null) {
    return (
      <div className="flex justify-center mb-4">
        <button
          type="button"
          onClick={() => {
            setPastDay(first);
            setPlaying(true);
          }}
          data-tour="timewalk"
          className={`${button} font-spooky tracking-wide text-grave-gold`}
          style={{ border: "1px solid rgba(200,168,75,0.4)" }}
          title="Replay your job hunt from the first application to tonight"
        >
          ⏳ Walk through time
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto mb-5 w-full max-w-xl px-4" role="group" aria-label="Walk through time">
      <div
        className="rounded px-4 py-3"
        style={{ background: "rgba(200,168,75,0.07)", border: "1px solid rgba(200,168,75,0.4)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-spooky text-grave-gold">
            ⏳ The graveyard on {formatLocalDate(pastDay)}
          </span>
          <span className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                if (!playing && pastDay >= today) setPastDay(first);
                setPlaying((p) => !p);
              }}
              className={`${button} text-grave-gold`}
              style={{ border: "1px solid rgba(200,168,75,0.4)" }}
            >
              {playing ? "❚❚ Pause" : "▶ Play"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setPastDay(null);
              }}
              className={`${button} text-grave-label`}
              style={{ border: "1px solid rgba(255,255,255,0.15)" }}
            >
              Return to tonight
            </button>
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={span}
          value={daysBetween(first, pastDay)}
          onChange={(e) => {
            setPlaying(false);
            setPastDay(addDays(first, Number(e.target.value)));
          }}
          className="w-full mt-3 accent-grave-gold"
          aria-label="Day to show the graveyard on"
          aria-valuetext={formatLocalDate(pastDay)}
        />
        <div className="flex justify-between text-xs mt-1 text-grave-muted">
          <span>{formatLocalDate(first, { month: "short", day: "numeric", year: "numeric" })}</span>
          <span>Tonight</span>
        </div>
      </div>
    </div>
  );
}

function StatsBar({
  total,
  graves,
  recentDeaths,
  ghosts,
  active,
  offers,
}: {
  total: number;
  graves: number;
  recentDeaths: number;
  ghosts: number;
  active: number;
  offers: number;
}) {
  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
  return (
    <div
      className="flex flex-wrap justify-center gap-x-6 gap-y-1 px-4 py-2 text-xs text-grave-muted"
      role="status"
      aria-label="Application statistics"
    >
      <span>
        <span className="text-grave-moon">{total}</span> total
      </span>
      <span>
        <span className="text-grave-glow">{graves}</span> {plural(graves, "grave", "graves")}
      </span>
      {recentDeaths > 0 && (
        <span>
          <span className="text-grave-rise">🩸 {recentDeaths}</span>{" "}
          {plural(recentDeaths, "death", "deaths")} in the last 30 days
        </span>
      )}
      {ghosts > 0 && (
        <span>
          <span className="text-grave-ghost">{ghosts}</span> {plural(ghosts, "ghost", "ghosts")}
        </span>
      )}
      <span>
        <span className="text-grave-alive">{active}</span> active
      </span>
      {offers > 0 && (
        <span>
          <span className="text-grave-gold">{offers}</span> {plural(offers, "offer", "offers")} 🎉
        </span>
      )}
    </div>
  );
}

/**
 * Where blood runs from the title: position, thickness, length and pace of each
 * drip. The longest drip plus its falling drop stays above the subtitle (mt-12).
 */
const DRIPS = [
  { left: 9, width: 5, height: 16, duration: 7, delay: -1 },
  { left: 21, width: 7, height: 24, duration: 9, delay: -5 },
  { left: 34, width: 4, height: 13, duration: 6, delay: -3 },
  { left: 47, width: 6, height: 20, duration: 8, delay: -6.5 },
  { left: 61, width: 5, height: 18, duration: 7.5, delay: -2 },
  { left: 73, width: 8, height: 26, duration: 10, delay: -8 },
  { left: 88, width: 4, height: 15, duration: 6.5, delay: -4 },
];

/** Blood creeping down from the title, a drop now and then falling from it */
function BloodDrips() {
  return (
    <div aria-hidden="true" className="absolute inset-x-[4%] top-[82%] h-10 pointer-events-none">
      {DRIPS.map((d) => (
        <span key={d.left}>
          <span
            className="absolute top-0 block rounded-b-full origin-top animate-drip"
            style={{
              left: `${d.left}%`,
              width: d.width,
              height: d.height,
              background: "linear-gradient(to bottom, #6a0808, #9e1414 60%, #c02020)",
              boxShadow: "inset 1px 0 1px rgba(255,140,140,0.35)",
              animationDuration: `${d.duration}s`,
              animationDelay: `${d.delay}s`,
            }}
          />
          <span
            className="absolute block rounded-full opacity-0 animate-drop"
            style={{
              left: `calc(${d.left}% + ${d.width * 0.1}px)`,
              top: d.height - 2,
              width: d.width * 0.8,
              height: d.width,
              background: "#a01414",
              animationDuration: `${d.duration}s`,
              animationDelay: `${d.delay}s`,
            }}
          />
        </span>
      ))}
    </div>
  );
}

/** "N applications aren't backed up": shown from BACKUP_NUDGE_AT, dismissible for this visit */
function BackupReminder({
  unbacked,
  onBackedUp,
}: {
  unbacked: number;
  onBackedUp: (maxId: number) => void;
}) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed || unbacked < BACKUP_NUDGE_AT) return null;
  return (
    <div
      role="status"
      className="mx-auto mt-2 mb-5 max-w-2xl px-4 py-2 rounded flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-grave-gold"
      style={{ border: "1px solid rgba(200,168,75,0.35)", background: "rgba(200,168,75,0.06)" }}
    >
      <span>
        <span className="inline-block animate-flicker" aria-hidden="true">🕯</span> {unbacked}{" "}
        application{unbacked === 1 ? "" : "s"} added since your last backup.
        They live only in this browser; if its data is cleared, they&apos;re gone for good.
      </span>
      <span className="flex gap-2">
        <button
          type="button"
          onClick={() => downloadBackup().then(onBackedUp)}
          className="px-3 py-1 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-gold"
          style={{ border: "1px solid rgba(200,168,75,0.5)" }}
        >
          ⬇ Export a backup
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="px-3 py-1 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-muted"
          style={{ border: "1px solid rgba(255,255,255,0.1)" }}
        >
          Not now
        </button>
      </span>
    </div>
  );
}

/** Shown while demo records exist: says the company names are fictional; clears the demo at once */
function DemoBanner({ onClearDemo, onStartTour }: { onClearDemo: () => void; onStartTour: () => void }) {
  return (
    <div
      role="status"
      className="mx-auto mt-2 mb-5 max-w-2xl px-4 py-2 rounded flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-grave-gold"
      style={{ border: "1px solid rgba(200,168,75,0.35)", background: "rgba(200,168,75,0.06)" }}
    >
      <span>🌱 You are walking a demo graveyard. Every company here is fictional.</span>
      <span className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={onStartTour}
          className="px-3 py-1 rounded transition-colors hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-gold"
          style={{ border: "1px solid rgba(200,168,75,0.5)" }}
        >
          ☽ Take the coroner&apos;s tour
        </button>
        <button
          type="button"
          onClick={onClearDemo}
          className="px-3 py-1 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-gold"
          style={{ border: "1px solid rgba(200,168,75,0.5)" }}
        >
          Clear the demo
        </button>
      </span>
    </div>
  );
}

/** A key to the omens, so every effect's meaning is spelled out (spooky-ui.md) */
function OmensKey({ onStartTour }: { onStartTour: () => void }) {
  const omens: [string, string][] = [
    ["Moon", "pale, amber after a death in the last 30 days, blood red after three"],
    ["A bleeding title", "three or more deaths in the last 30 days, with the blood moon"],
    ["Eyes in the dark", "graves the coroner hasn't examined yet; request an autopsy and they close"],
    ["Ravens overhead", "applications still waiting for news"],
    ["Fog", "thickens with every ghost"],
    ["Darkness at the edges", "the share of your applications that died"],
    ["Tombstone shape", "how far it got: stone = Applied, cross = recruiter screen, obelisk = technical interview, monument = final round"],
    ["Fresh earth and rising mist, cracks, moss", "how long ago it died: under two weeks, under six months, older"],
    ["A hand clawing out of the ground", "the cooldown is over and it is ready to resurrect"],
    ["An open, empty grave", "it has risen: you applied again, and the living one carries its prevention plan"],
    ["A ghost's red eyes and flicker", "silent for twice your ghost threshold; it fades the longer it waits"],
    ["Lightning and a tolling bell", "an application has just died"],
    ["Dawn breaking, a sun rising", "an application has just become an offer"],
    ["A crystal ball beside a living application", "it has reached a stage where earlier applications died; open it for the coroner's warnings"],
  ];
  return (
    <>
    <div className="mx-auto max-w-2xl px-4 pb-3 text-center">
      <button
        type="button"
        onClick={onStartTour}
        className="px-3 py-1 rounded font-spooky tracking-wide text-grave-label transition-colors hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-grave-glow"
      >
        ☽ Take the coroner&apos;s tour
      </button>
    </div>
    <details className="mx-auto max-w-2xl px-4 pb-6 text-sm text-grave-muted">
      <summary className="cursor-pointer text-center font-spooky tracking-wide text-grave-label rounded focus-visible:ring-2 focus-visible:ring-grave-glow">
        ☽ Reading the omens
      </summary>
      <dl className="mt-3 grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
        {omens.map(([sign, meaning]) => (
          <div key={sign} className="contents">
            <dt className="font-spooky text-grave-label">{sign}</dt>
            <dd className="mb-1 sm:mb-0">{meaning}</dd>
          </div>
        ))}
      </dl>
    </details>
    </>
  );
}

function ActiveRow({
  app,
  premonition,
  tourAnchor,
  onClick,
}: {
  app: Application;
  premonition?: Premonition | null;
  tourAnchor?: string;
  onClick: () => void;
}) {
  const isOffer = app.status === "Offer";
  const risenFrom = app.parentGraveId != null;
  const progress = risenFrom ? planProgress(app) : null;
  const risenLabel = risenFrom
    ? `. Risen from an earlier grave${progress ? `; prevention plan ${progress.done} of ${progress.total} done` : ""}`
    : "";
  const premonitionLabel = premonition
    ? `; a premonition: you have died at this stage ${premonition.deaths} ${premonition.deaths === 1 ? "time" : "times"} before`
    : "";
  return (
    <button
      onClick={onClick}
      data-tour={tourAnchor}
      className="w-full text-left px-4 py-3 rounded transition-colors duration-150 group focus-visible:ring-2 focus-visible:ring-grave-glow"
      style={{
        background: isOffer
          ? "rgba(200,168,75,0.08)"
          : risenFrom
            ? "rgba(124,92,191,0.07)"
            : "rgba(255,255,255,0.03)",
        border: `1px solid ${isOffer ? "rgba(200,168,75,0.3)" : risenFrom ? "rgba(124,92,191,0.3)" : "rgba(255,255,255,0.06)"}`,
      }}
      aria-label={`${app.company} — ${app.role}. Status: ${app.status}${risenLabel}${premonitionLabel}`}
    >
      {/* On a narrow screen the status side wraps below, instead of squeezing the name */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        <div className="min-w-0">
          <span
            className={`font-spooky text-sm ${isOffer ? "text-grave-gold" : "text-grave-fog"}`}
          >
            {isOffer && "🎉 "}{app.company}
          </span>
          <span className="ml-2 text-xs italic text-grave-muted">{app.role}</span>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {risenFrom && (
            <span className="text-xs font-spooky text-grave-lift whitespace-nowrap">
              ☽ Risen{progress ? ` · ${progress.done}/${progress.total}` : ""}
            </span>
          )}
          {premonition && (
            <span aria-hidden="true" className="text-grave-ghost">🔮</span>
          )}
          <span
            className={`text-xs px-2 py-0.5 rounded-full ${isOffer ? "text-grave-gold" : "text-grave-alive"}`}
            style={{
              background: isOffer ? "rgba(200,168,75,0.2)" : "rgba(74,138,90,0.2)",
              border: `1px solid ${isOffer ? "rgba(200,168,75,0.4)" : "rgba(74,138,90,0.4)"}`,
            }}
          >
            {app.stage}
          </span>
          <span className="text-xs text-grave-subtle">
            {formatLocalDate(app.dateApplied, {
              month: "short",
              day: "numeric",
            })}
          </span>
        </div>
      </div>
    </button>
  );
}

function EmptyGraveyard({
  onAddNew,
  onPasteEmail,
  onLoadDemo,
}: {
  onAddNew: () => void;
  onPasteEmail: () => void;
  onLoadDemo: () => void;
}) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-20">
      <div className="text-6xl mb-4" aria-hidden="true">
        🌑
      </div>
      <h2 className="text-2xl font-spooky mb-2 text-grave-muted">
        The graveyard awaits
      </h2>
      <p className="text-sm mb-8 max-w-sm text-grave-muted">
        No souls have yet been interred. Add your first application, and when it
        meets its fate, it shall rise here as a tombstone.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          onClick={onLoadDemo}
          className="px-6 py-3 font-spooky tracking-wide rounded transition-all duration-200 hover:scale-105 focus-visible:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-glow"
          style={{
            background: "rgba(124,92,191,0.2)",
            border: "1px solid rgba(124,92,191,0.5)",
            boxShadow: "0 0 20px rgba(124,92,191,0.2)",
          }}
        >
          🌱 Wander a demo graveyard
        </button>
        <button
          onClick={onAddNew}
          className="px-6 py-3 font-spooky tracking-wide rounded transition-all duration-200 hover:scale-105 focus-visible:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-dim"
          style={{ border: "1px solid rgba(255,255,255,0.1)" }}
        >
          + Add First Application
        </button>
        <button
          onClick={onPasteEmail}
          className="px-6 py-3 font-spooky tracking-wide rounded transition-all duration-200 hover:scale-105 focus-visible:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-dim"
          style={{ border: "1px solid rgba(255,255,255,0.1)" }}
        >
          ✉ Paste Rejection Email
        </button>
      </div>
      <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 justify-center">
        <a className="gs-link" href="/wrapped">Make an anonymous year card →</a>
        <a className="gs-link" href="/practice">Try a 60-second interview question →</a>
      </div>
    </div>
  );
}

function FenceRow() {
  const posts = Array.from({ length: 24 });
  return (
    <div className="absolute bottom-0 left-0 right-0 flex justify-around items-end pb-2">
      {posts.map((_, i) => (
        <div
          key={i}
          className="flex flex-col items-center"
          aria-hidden="true"
        >
          {/* Picket top */}
          <div
            style={{
              width: "6px",
              height: "8px",
              clipPath: "polygon(50% 0%, 100% 40%, 100% 100%, 0% 100%, 0% 40%)",
              background: "#1a2a1a",
              borderTop: "1px solid #2a3a2a",
            }}
          />
          <div
            style={{
              width: "6px",
              height: "32px",
              background: "#1a2a1a",
              borderLeft: "1px solid #2a3a2a",
              borderRight: "1px solid #111a11",
            }}
          />
        </div>
      ))}
    </div>
  );
}
