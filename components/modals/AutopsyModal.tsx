"use client";

import { useEffect, useId, useRef, useState } from "react";
import { autopsyScript, canSpeak, speakLines } from "@/lib/speech";
import { buildResurrectionCalendar, icsTimestamp, reminderFileName } from "@/lib/calendar";
import { Modal } from "./Modal";
import { DeleteButton } from "@/components/ui/DeleteButton";
import { Flatline } from "@/components/ui/Flatline";
import type { Application, AutopsyReport, Premonition } from "@/lib/types";
import {
  isReadyToResurrect,
  getLocalDateString,
  formatLocalDate,
  deathDateProblem,
  nextStage,
} from "@/lib/types";
import { drawTombstoneCard, STAGE_PHRASE, tombstoneFileName } from "@/lib/shareCard";
import { saveFile } from "@/lib/backup";

interface AutopsyModalProps {
  application: Application;
  onClose: () => void;
  onRequestAutopsy: () => Promise<void>;
  onResurrect: () => void;
  onEdit: () => void;
  autopsyError?: string;
  onMarkRejected?: (app: Application, date: string, rejectionEmail?: string) => void;
  /** Active only: moves the application to the next stage */
  onAdvanceStage?: () => void;
  /** Active only: turns the application into an offer */
  onMarkOffer?: () => void;
  onDelete?: () => void;
  /** The application this grave rose as, once it has risen */
  risenAs?: Application;
  /** The grave a risen application came from, if it still exists */
  parentGrave?: Application;
  /** Opens another application's dialog (the risen one, or the old grave) */
  onOpenApplication?: (app: Application) => void;
  /** Saves the ticks on a risen application's prevention plan */
  onSavePlanChecklist?: (checklist: boolean[]) => void;
  /** Active only: what the graves at this application's stage have taught */
  premonition?: Premonition | null;
}

export function AutopsyModal({
  application,
  onClose,
  onRequestAutopsy,
  onResurrect,
  onEdit,
  autopsyError,
  onMarkRejected,
  onAdvanceStage,
  onMarkOffer,
  onDelete,
  risenAs,
  parentGrave,
  onOpenApplication,
  onSavePlanChecklist,
  premonition,
}: AutopsyModalProps) {
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState("");
  const [showRejectPicker, setShowRejectPicker] = useState(false);
  const [rejectDate, setRejectDate] = useState(getLocalDateString());
  const [rejectionEmailDraft, setRejectionEmailDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const pickerId = useId();
  // The coroner reading the report aloud (the browser's own speech)
  const [speechOk] = useState(canSpeak);
  const [reading, setReading] = useState(false);
  const stopReading = useRef<(() => void) | null>(null);
  useEffect(() => () => stopReading.current?.(), []); // closing the dialog silences him

  function toggleReading(report: AutopsyReport) {
    if (reading) {
      stopReading.current?.();
      return;
    }
    setReading(true);
    stopReading.current = speakLines(autopsyScript(application, report), () => setReading(false));
  }

  const isGrave =
    application.status === "Rejected" || application.status === "Ghosted";
  // Each grave rises once
  const ready = isReadyToResurrect(application) && !risenAs;
  const rejectProblem = rejectDate
    ? deathDateProblem(application.dateApplied, rejectDate, getLocalDateString())
    : null;
  // A risen application carries the plan; older records only point at their grave
  const plan = application.preventionPlan ?? parentGrave?.autopsy?.preventionPlan ?? [];

  async function saveImage() {
    setSaving(true);
    setLocalError("");
    try {
      const png = await drawTombstoneCard(application);
      saveFile(png, tombstoneFileName(application.company));
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "The stonemason dropped his chisel. Try again."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleAutopsy() {
    setLoading(true);
    setLocalError("");
    try {
      await onRequestAutopsy();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  const displayedError = autopsyError || localError;

  return (
    <Modal
      title={
        isGrave
          ? `✦ Autopsy Report — ${application.company}`
          : `${application.company} — ${application.role}`
      }
      onClose={onClose}
      wide
    >
      {/* Application header */}
      <div
        className="mb-5 p-4 rounded"
        style={{
          background: "rgba(255,255,255,0.03)",
          border: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h3 className="text-xl font-spooky text-grave-fog">{application.role}</h3>
            <p className="text-sm italic mt-0.5 text-grave-muted">{application.company}</p>
          </div>
          <div className="flex flex-col items-end gap-1 text-xs text-grave-muted">
            <span>Applied: {fmtDate(application.dateApplied)}</span>
            {application.dateOfDeath && (
              <span className="text-grave-rise">† Died: {fmtDate(application.dateOfDeath)}</span>
            )}
            <span>Stage: {application.stage}</span>
            <StatusBadge status={application.status} />
          </div>
        </div>

        {application.notes && (
          <p className="mt-3 text-sm italic text-grave-muted">{application.notes}</p>
        )}
      </div>

      {/* Autopsy report */}
      {isGrave && (
        <>
          {application.autopsy ? (
            <AutopsyReport
              report={application.autopsy}
              stageOfDeath={application.stageOfDeath}
              status={application.status}
              caseNumber={application.id}
            />
          ) : (
            <div className="text-center py-8">
              <div className="text-4xl mb-3" aria-hidden="true">
                🔬
              </div>
              <p className="text-sm mb-4 text-grave-muted">
                The coroner&apos;s table is empty. Request an autopsy to learn
                what felled this application.
              </p>

              {displayedError && (
                <div
                  className="mb-4 p-3 rounded text-sm text-left text-grave-rise"
                  style={{
                    background: "rgba(139,26,26,0.15)",
                    border: "1px solid rgba(139,26,26,0.4)",
                  }}
                  role="alert"
                >
                  {displayedError}
                </div>
              )}

              <button
                onClick={handleAutopsy}
                disabled={loading}
                className="px-6 py-3 font-spooky tracking-wide rounded transition-all duration-200 hover:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow disabled:opacity-50 disabled:cursor-not-allowed text-grave-lift"
                style={{
                  background: "rgba(124,92,191,0.2)",
                  border: "1px solid rgba(124,92,191,0.5)",
                }}
              >
                {loading ? "⏳ The coroner examines…" : "☠ Request Autopsy"}
              </button>
              {loading && <Flatline />}
            </div>
          )}

          {application.autopsy && displayedError && (
            <div
              className="mb-4 p-3 rounded text-sm text-grave-rise"
              style={{
                background: "rgba(139,26,26,0.15)",
                border: "1px solid rgba(139,26,26,0.4)",
              }}
              role="alert"
            >
              {displayedError}
            </div>
          )}

          {/* Hear the report read aloud; or ask for a fresh autopsy */}
          {application.autopsy && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {speechOk && (
                <button
                  onClick={() => toggleReading(application.autopsy!)}
                  aria-pressed={reading}
                  className="text-xs px-4 py-2 rounded opacity-80 hover:opacity-100 transition-opacity focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-gold"
                  style={{ border: "1px solid rgba(200,168,75,0.4)" }}
                >
                  {reading ? "■ Stop reading" : "🗣 Hear the coroner"}
                </button>
              )}
              <button
                onClick={handleAutopsy}
                disabled={loading}
                className="text-xs px-4 py-2 rounded opacity-60 hover:opacity-100 transition-opacity focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-glow"
                style={{ border: "1px solid rgba(124,92,191,0.3)" }}
              >
                {loading ? "⏳ Examining…" : "🔄 Re-request autopsy"}
              </button>
            </div>
          )}
          {application.autopsy && loading && (
            <div className="flex justify-center">
              <Flatline />
            </div>
          )}

          {/* Resurrection panel */}
          {application.resurrectionDate && (
            <ResurrectionPanel
              application={application}
              ready={ready}
              onResurrect={onResurrect}
              risenAs={risenAs}
              onOpenRisen={risenAs && onOpenApplication ? () => onOpenApplication(risenAs) : undefined}
            />
          )}
        </>
      )}

      {/* A living application at a stage where earlier ones died */}
      {!isGrave && premonition && <PremonitionPanel premonition={premonition} />}

      {/* A risen application: the coroner's plan for this second life */}
      {!isGrave && application.parentGraveId != null && plan.length > 0 && (
        <PlanChecklist
          plan={plan}
          initial={application.preventionPlanChecklist}
          parentGrave={parentGrave}
          onChange={onSavePlanChecklist}
          onOpenGrave={
            parentGrave && onOpenApplication ? () => onOpenApplication(parentGrave) : undefined
          }
        />
      )}
      {/* Footer actions */}
      <div className="flex items-start justify-between gap-3 mt-6 pt-4" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={onEdit}
            className="text-sm px-4 py-2 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-muted"
            style={{ border: "1px solid rgba(255,255,255,0.1)" }}
          >
            ✏ Edit
          </button>
          {isGrave && (
            <button
              onClick={saveImage}
              disabled={saving}
              className="text-sm px-4 py-2 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow disabled:opacity-50 text-grave-muted"
              style={{ border: "1px solid rgba(255,255,255,0.1)" }}
              title="Save this tombstone as an image to share"
            >
              {saving ? "⏳ Carving…" : "🖼 Save as image"}
            </button>
          )}
          {application.status === "Active" && onAdvanceStage && nextStage(application.stage) && (
            <button
              onClick={onAdvanceStage}
              className="text-sm px-4 py-2 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-alive"
              style={{ border: "1px solid rgba(74,138,90,0.4)" }}
            >
              ➜ Moved on to {nextStage(application.stage)}
            </button>
          )}
          {application.status === "Active" && onMarkOffer && (
            <button
              onClick={onMarkOffer}
              className="text-sm px-4 py-2 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-gold"
              style={{ border: "1px solid rgba(200,168,75,0.4)" }}
            >
              🌅 An offer!
            </button>
          )}
          {application.status === "Active" && onMarkRejected && (
            <button
              onClick={() => {
                setShowRejectPicker((v) => !v);
                setRejectDate(getLocalDateString());
              }}
              aria-expanded={showRejectPicker}
              aria-controls={pickerId}
              className="text-sm px-4 py-2 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-rise"
              style={{ border: "1px solid rgba(139,26,26,0.4)" }}
            >
              🪦 Mark as Rejected
            </button>
          )}
          {onDelete && (
            <DeleteButton
              label={`${application.role} at ${application.company}`}
              onDelete={onDelete}
            />
          )}
        </div>
        <button
          onClick={onClose}
          className="text-sm px-4 py-2 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-muted"
          style={{ border: "1px solid rgba(255,255,255,0.1)" }}
        >
          Close
        </button>
      </div>

      {/* Inline "Mark as Rejected" picker: date, then the optional email (rejection-email-intake Requirement 8) */}
      {showRejectPicker && application.status === "Active" && onMarkRejected && (
        <div
          id={pickerId}
          className="mt-3 p-3 rounded space-y-3"
          style={{
            background: "rgba(139,26,26,0.1)",
            border: "1px solid rgba(139,26,26,0.3)",
          }}
        >
          <label className="flex flex-wrap items-center gap-3 text-xs text-grave-rise">
            Date rejected:
            <input
              type="date"
              value={rejectDate}
              min={application.dateApplied}
              max={getLocalDateString()}
              aria-invalid={rejectProblem !== null}
              aria-describedby={rejectProblem ? `${pickerId}-problem` : undefined}
              onChange={(e) => setRejectDate(e.target.value)}
              className="text-sm rounded px-2 py-1 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-fog"
              style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(139,26,26,0.4)",
              }}
            />
          </label>
          {rejectProblem && (
            <p id={`${pickerId}-problem`} className="text-xs text-grave-rise" role="alert">
              {rejectProblem}
            </p>
          )}
          <label className="block text-xs text-grave-rise">
            Rejection email (optional)
            <textarea
              value={rejectionEmailDraft}
              onChange={(e) => setRejectionEmailDraft(e.target.value)}
              rows={3}
              aria-required="false"
              placeholder="Paste the death notice here, so the coroner can read it at the autopsy."
              className="mt-1.5 w-full text-sm rounded px-2 py-1.5 resize-none placeholder-grave-dim focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-fog"
              style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(139,26,26,0.4)",
              }}
            />
          </label>
          <div className="flex gap-3">
            <button
              onClick={() => {
                onMarkRejected(application, rejectDate, rejectionEmailDraft.trim() || undefined);
                setShowRejectPicker(false);
                setRejectionEmailDraft("");
              }}
              disabled={!rejectDate || rejectProblem !== null}
              className="text-sm px-4 py-1.5 rounded transition-all hover:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow disabled:opacity-50 disabled:cursor-not-allowed text-grave-rise"
              style={{
                background: "rgba(139,26,26,0.25)",
                border: "1px solid rgba(139,26,26,0.5)",
              }}
            >
              Confirm
            </button>
            <button
              onClick={() => setShowRejectPicker(false)}
              className="text-xs px-3 py-1.5 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-muted"
              style={{ border: "1px solid rgba(255,255,255,0.1)" }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function AutopsyReport({
  report,
  stageOfDeath,
  status,
  caseNumber,
}: {
  report: AutopsyReport;
  stageOfDeath?: string;
  status: string;
  caseNumber?: number;
}) {
  return (
    <div
      className="coroner-paper rounded-lg p-6 font-mono text-sm leading-relaxed"
      style={{ color: "#1a1008" }}
      aria-label="Autopsy report"
    >
      {/* Header */}
      <div className="text-center mb-4 pb-3" style={{ borderBottom: "2px solid rgba(0,0,0,0.15)" }}>
        {caseNumber !== undefined && (
          <div className="text-xs tracking-widest opacity-70">
            CASE No. {String(caseNumber).padStart(4, "0")}
          </div>
        )}
        <div className="text-xs tracking-widest uppercase opacity-70">
          Office of the Coroner — Dr. Cornelius Grimsby
        </div>
        <div className="font-bold text-base mt-1 tracking-wide">
          POST-MORTEM EXAMINATION
        </div>
        {stageOfDeath && (
          <div className="text-xs mt-1 opacity-70">
            Deceased at stage: {stageOfDeath}
          </div>
        )}
      </div>

      {/* Epitaph */}
      {report.epitaph && (
        <div className="text-center italic text-base my-3 font-serif" style={{ color: "#3a2008" }}>
          &ldquo;{report.epitaph}&rdquo;
        </div>
      )}

      <Section title="Cause of Death">
        <p>{report.causeOfDeath}</p>
      </Section>

      <Section title="Fatal Wound">
        <p>{report.fatalWound}</p>
      </Section>

      {report.contributingFactors?.length > 0 && (
        <Section title="Contributing Factors">
          <ul className="list-none space-y-1">
            {report.contributingFactors.map((f, i) => (
              <li key={i} className="flex gap-2">
                <span style={{ color: "#8b1a1a" }}>⚔</span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {report.lessons?.length > 0 && (
        <Section title="Lessons from the Autopsy">
          <ul className="list-none space-y-1">
            {report.lessons.map((l, i) => (
              <li key={i} className="flex gap-2">
                <span style={{ color: "#2d5a3d" }}>✦</span>
                <span>{l}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {report.preventionPlan?.length > 0 && (
        <Section title="Prevention Plan — For the Next Life">
          <ol className="list-none space-y-2">
            {report.preventionPlan.map((p, i) => (
              <li key={i} className="flex gap-2">
                <span
                  className="font-bold w-5 h-5 flex items-center justify-center rounded-full text-xs flex-shrink-0"
                  style={{
                    background: "rgba(45,90,61,0.2)",
                    border: "1px solid rgba(45,90,61,0.4)",
                    color: "#2d5a3d",
                  }}
                >
                  {i + 1}
                </span>
                <span>{p}</span>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {/* The status, rubber-stamped in red, beside the coroner's signature */}
      <div className="flex items-end justify-between gap-4 mt-5">
        <div
          className="px-3 py-1 text-xs font-bold uppercase tracking-widest"
          style={{
            color: "#8b1a1a",
            border: "3px double #8b1a1a",
            transform: "rotate(-7deg)",
            opacity: 0.88,
          }}
        >
          {status === "Ghosted" ? "Missing — presumed dead" : "Deceased"}
        </div>
        <div className="text-right text-xs opacity-70 italic">— Dr. C. Grimsby, Coroner</div>
      </div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      <h4
        className="text-xs tracking-widest uppercase font-bold mb-1.5"
        style={{ color: "#6a4a08", borderBottom: "1px solid rgba(0,0,0,0.1)", paddingBottom: "2px" }}
      >
        {title}
      </h4>
      {children}
    </div>
  );
}

function ResurrectionPanel({
  application,
  ready,
  onResurrect,
  risenAs,
  onOpenRisen,
}: {
  application: Application;
  ready: boolean;
  onResurrect: () => void;
  risenAs?: Application;
  onOpenRisen?: () => void;
}) {
  if (risenAs) {
    return (
      <div
        className="mt-5 p-4 rounded"
        style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(124,92,191,0.25)" }}
        aria-label="Resurrection status"
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <div className="text-xs font-spooky text-grave-lift">☽ Risen — the grave stands empty</div>
            <div className="text-xs mt-0.5 text-grave-muted">
              Reapplied {fmtDate(risenAs.dateApplied)} · now {risenAs.status}
            </div>
          </div>
          {onOpenRisen && (
            <button
              onClick={onOpenRisen}
              className="px-4 py-2 text-sm rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-lift"
              style={{ border: "1px solid rgba(124,92,191,0.5)" }}
            >
              Visit the living →
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div
      className="mt-5 p-4 rounded"
      style={{
        background: ready
          ? "rgba(124,92,191,0.12)"
          : "rgba(255,255,255,0.03)",
        border: `1px solid ${ready ? "rgba(124,92,191,0.4)" : "rgba(255,255,255,0.06)"}`,
      }}
      aria-label="Resurrection status"
    >
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className={`text-xs font-spooky ${ready ? "text-grave-lift" : "text-grave-muted"}`}>
            {ready ? "✦ Ready to Resurrect ✦" : "⌛ Resting in peace until…"}
          </div>
          <div className={`text-xs mt-0.5 ${ready ? "text-grave-glow" : "text-grave-muted"}`}>
            {fmtDate(application.resurrectionDate!)}
          </div>
        </div>
        {ready && (
          <button
            onClick={onResurrect}
            className="px-4 py-2 text-sm font-spooky rounded tracking-wide transition-all duration-200 hover:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-lift"
            style={{
              background: "rgba(124,92,191,0.25)",
              border: "1px solid rgba(124,92,191,0.6)",
            }}
          >
            ☽ Resurrect
          </button>
        )}
        {!ready && (
          <button
            onClick={() =>
              saveFile(
                new Blob([buildResurrectionCalendar([application], icsTimestamp(new Date().toISOString()))], {
                  type: "text/calendar;charset=utf-8",
                }),
                reminderFileName(application.company)
              )
            }
            className="px-4 py-2 text-xs rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-muted"
            style={{ border: "1px solid rgba(255,255,255,0.12)" }}
            title="A calendar file with a reminder on the day it may rise"
          >
            📅 Remind me
          </button>
        )}
      </div>
    </div>
  );
}

/** What the dead at this stage can tell a living application */
function PremonitionPanel({ premonition }: { premonition: Premonition }) {
  const { stage, deaths, examined, warnings } = premonition;
  return (
    <section
      className="mb-4 p-4 rounded"
      style={{ background: "rgba(160,180,255,0.06)", border: "1px solid rgba(160,180,255,0.3)" }}
      aria-label="A premonition"
    >
      <h3 className="font-spooky text-sm text-grave-ghost mb-2">🔮 A premonition</h3>
      <p className="text-sm text-grave-fog">
        You have died at {STAGE_PHRASE[stage]} {deaths} {deaths === 1 ? "time" : "times"} before.
      </p>
      {examined === 0 ? (
        <p className="mt-2 text-sm text-grave-muted">
          None of those graves has been examined yet. Request their autopsies and the coroner will have advice for
          this one.
        </p>
      ) : (
        warnings.length > 0 && (
          <ul className="mt-2 space-y-1.5 list-none">
            {warnings.map((w, i) => (
              <li key={i} className="flex gap-2 text-sm text-grave-fog">
                <span aria-hidden="true" className="text-grave-ghost">✦</span>
                <span>{w}</span>
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  );
}

/** A risen application's prevention plan, ticked off as the steps are done */
function PlanChecklist({
  plan,
  initial,
  parentGrave,
  onChange,
  onOpenGrave,
}: {
  plan: string[];
  initial?: boolean[];
  parentGrave?: Application;
  onChange?: (checklist: boolean[]) => void;
  onOpenGrave?: () => void;
}) {
  const [checked, setChecked] = useState<boolean[]>(() => plan.map((_, i) => initial?.[i] ?? false));
  const done = checked.filter(Boolean).length;

  function toggle(i: number) {
    const next = checked.map((c, j) => (j === i ? !c : c));
    setChecked(next);
    onChange?.(next);
  }

  return (
    <section
      className="mb-2 p-4 rounded"
      style={{ background: "rgba(124,92,191,0.08)", border: "1px solid rgba(124,92,191,0.3)" }}
      aria-label="Prevention plan from the coroner"
    >
      <div className="flex items-baseline justify-between gap-3 flex-wrap mb-3">
        <h3 className="font-spooky text-sm text-grave-lift">☽ Risen from the grave: the coroner&apos;s plan</h3>
        <span className="text-xs text-grave-muted" aria-live="polite">
          {done} of {plan.length} done
        </span>
      </div>
      <div className="space-y-2" role="group" aria-label="Prevention plan checklist">
        {plan.map((step, i) => (
          <label
            key={i}
            className="flex items-start gap-3 p-2.5 rounded cursor-pointer transition-colors duration-150 focus-within:ring-2 focus-within:ring-grave-glow"
            style={{
              background: checked[i] ? "rgba(74,138,90,0.1)" : "rgba(255,255,255,0.03)",
              border: `1px solid ${checked[i] ? "rgba(74,138,90,0.3)" : "rgba(255,255,255,0.06)"}`,
            }}
          >
            <span
              className="mt-0.5 w-5 h-5 flex-shrink-0 rounded flex items-center justify-center text-xs text-grave-alive"
              style={{
                background: checked[i] ? "rgba(74,138,90,0.4)" : "rgba(255,255,255,0.05)",
                border: `1px solid ${checked[i] ? "rgba(74,138,90,0.6)" : "rgba(255,255,255,0.1)"}`,
              }}
              aria-hidden="true"
            >
              {checked[i] ? "✓" : ""}
            </span>
            <input type="checkbox" checked={checked[i]} onChange={() => toggle(i)} className="sr-only" aria-label={step} />
            <span className={`text-sm ${checked[i] ? "line-through text-grave-muted" : "text-grave-fog"}`}>{step}</span>
          </label>
        ))}
      </div>
      {parentGrave?.dateOfDeath && (
        <p className="mt-3 text-xs text-grave-muted">
          From the autopsy of the application that died {fmtDate(parentGrave.dateOfDeath)}.{" "}
          {onOpenGrave && (
            <button
              type="button"
              onClick={onOpenGrave}
              className="underline underline-offset-2 rounded hover:text-grave-label focus-visible:ring-2 focus-visible:ring-grave-glow"
            >
              Visit the old grave
            </button>
          )}
        </p>
      )}
    </section>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    Active: "text-grave-alive",
    Rejected: "text-grave-reject",
    Ghosted: "text-grave-ghost",
    Offer: "text-grave-gold",
  };
  const icons: Record<string, string> = {
    Active: "🌱",
    Rejected: "🪦",
    Ghosted: "👻",
    Offer: "🎉",
  };
  return (
    <span className={`font-spooky ${styles[status] ?? ""}`}>
      {icons[status] ?? ""} {status}
    </span>
  );
}

function fmtDate(d: string) {
  return formatLocalDate(d);
}
