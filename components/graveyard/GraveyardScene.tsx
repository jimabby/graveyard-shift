"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { formatLocalDate, isGhost } from "@/lib/types";
import type { Application, AppSettings } from "@/lib/types";
import { Tombstone, GhostFigure } from "./Tombstone";
import { MoonAndSky } from "./MoonAndSky";

interface GraveyardSceneProps {
  settings: AppSettings;
  onTombstoneClick: (app: Application) => void;
  onGhostClick: (app: Application) => void;
  onAddNew: () => void;
  onPasteEmail: () => void;
}

export function GraveyardScene({
  settings,
  onTombstoneClick,
  onGhostClick,
  onAddNew,
  onPasteEmail,
}: GraveyardSceneProps) {
  const applications = useLiveQuery(() => db.applications.toArray(), []);

  const graves =
    applications?.filter(
      (a) => a.status === "Rejected" || a.status === "Ghosted"
    ) ?? [];

  const ghosts =
    applications?.filter(
      (a) => a.status === "Active" && isGhost(a, settings.ghostThresholdDays)
    ) ?? [];

  const activeClean =
    applications?.filter(
      (a) => a.status === "Active" && !isGhost(a, settings.ghostThresholdDays)
    ) ?? [];

  const offers = applications?.filter((a) => a.status === "Offer") ?? [];

  // No landmark roles here: page.tsx's <main> is the main landmark (costume-polish Requirement 5)
  return (
    <div className="relative min-h-screen overflow-hidden">
      <MoonAndSky />

      {/* Content layer */}
      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Title */}
        <div className="text-center pt-10 pb-4 px-4">
          <h1
            className="text-4xl md:text-6xl font-spooky tracking-widest text-grave-moon"
            style={{ textShadow: "0 0 20px #f0e8c066, 0 2px 4px rgba(0,0,0,0.8)" }}
          >
            ☽ Graveyard Shift ☾
          </h1>
          <p className="mt-2 text-sm italic text-grave-muted">
            Where rejected applications find their rest — and their lessons.
          </p>
        </div>

        {/* Stats bar */}
        {applications && applications.length > 0 && (
          <StatsBar
            total={applications.length}
            graves={graves.length}
            ghosts={ghosts.length}
            active={activeClean.length}
            offers={offers.length}
          />
        )}

        {/* Empty state */}
        {(!applications || applications.length === 0) && (
          <EmptyGraveyard onAddNew={onAddNew} onPasteEmail={onPasteEmail} />
        )}

        {/* Ghosts section */}
        {ghosts.length > 0 && (
          <section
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
                  onClick={() => onGhostClick(app)}
                />
              ))}
            </div>
          </section>
        )}

        {/* Graveyard main scene */}
        {graves.length > 0 && (
          <section
            className="flex-1 px-4 pb-8 mt-auto"
            aria-label="Tombstones"
          >
            <h2 className="text-center text-lg font-spooky mb-2 text-grave-dim">
              ✦ The Departed ✦
            </h2>
            <div
              className="flex flex-wrap justify-center items-end gap-4 md:gap-6 mt-6 pb-4"
              style={{ minHeight: "200px" }}
            >
              {graves.map((app) => (
                <Tombstone
                  key={app.id}
                  application={app}
                  onClick={() => onTombstoneClick(app)}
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
                  onClick={() => onTombstoneClick(app)}
                />
              ))}
            </div>
          </section>
        )}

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

function StatsBar({
  total,
  graves,
  ghosts,
  active,
  offers,
}: {
  total: number;
  graves: number;
  ghosts: number;
  active: number;
  offers: number;
}) {
  return (
    <div
      className="flex justify-center gap-6 px-4 py-2 text-xs text-grave-muted"
      role="status"
      aria-label="Application statistics"
    >
      <span>
        <span className="text-grave-moon">{total}</span> total
      </span>
      <span>
        <span className="text-grave-glow">{graves}</span> graves
      </span>
      {ghosts > 0 && (
        <span>
          <span className="text-grave-ghost">{ghosts}</span> ghosts
        </span>
      )}
      <span>
        <span className="text-grave-alive">{active}</span> active
      </span>
      {offers > 0 && (
        <span>
          <span className="text-grave-gold">{offers}</span> 🎉
        </span>
      )}
    </div>
  );
}

function ActiveRow({
  app,
  onClick,
}: {
  app: Application;
  onClick: () => void;
}) {
  const isOffer = app.status === "Offer";
  return (
    <button
      onClick={onClick}
      className="w-full text-left px-4 py-3 rounded transition-colors duration-150 group focus-visible:ring-2 focus-visible:ring-grave-glow"
      style={{
        background: isOffer ? "rgba(200,168,75,0.08)" : "rgba(255,255,255,0.03)",
        border: `1px solid ${isOffer ? "rgba(200,168,75,0.3)" : "rgba(255,255,255,0.06)"}`,
      }}
      aria-label={`${app.company} — ${app.role}. Status: ${app.status}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <span
            className={`font-spooky text-sm ${isOffer ? "text-grave-gold" : "text-grave-fog"}`}
          >
            {isOffer && "🎉 "}{app.company}
          </span>
          <span className="ml-2 text-xs italic text-grave-muted">{app.role}</span>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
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
}: {
  onAddNew: () => void;
  onPasteEmail: () => void;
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
          onClick={onAddNew}
          className="px-6 py-3 font-spooky tracking-wide rounded transition-all duration-200 hover:scale-105 focus-visible:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-glow"
          style={{
            background: "rgba(124,92,191,0.2)",
            border: "1px solid rgba(124,92,191,0.5)",
            boxShadow: "0 0 20px rgba(124,92,191,0.2)",
          }}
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
