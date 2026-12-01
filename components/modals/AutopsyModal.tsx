"use client";

import { useId, useState } from "react";
import { Modal } from "./Modal";
import { DeleteButton } from "@/components/ui/DeleteButton";
import { Flatline } from "@/components/ui/Flatline";
import type { Application, AutopsyReport } from "@/lib/types";
import { isReadyToResurrect, getLocalDateString, formatLocalDate } from "@/lib/types";

interface AutopsyModalProps {
  application: Application;
  onClose: () => void;
  onRequestAutopsy: () => Promise<void>;
  onResurrect: () => void;
  onEdit: () => void;
  autopsyError?: string;
  onMarkRejected?: (app: Application, date: string, rejectionEmail?: string) => void;
  onDelete?: () => void;
}

export function AutopsyModal({
  application,
  onClose,
  onRequestAutopsy,
  onResurrect,
  onEdit,
  autopsyError,
  onMarkRejected,
  onDelete,
}: AutopsyModalProps) {
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState("");
  const [showRejectPicker, setShowRejectPicker] = useState(false);
  const [rejectDate, setRejectDate] = useState(getLocalDateString());
  const [rejectionEmailDraft, setRejectionEmailDraft] = useState("");
  const pickerId = useId();

  const isGrave =
    application.status === "Rejected" || application.status === "Ghosted";
  const ready = isReadyToResurrect(application);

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

          {/* Re-autopsy button if already has one */}
          {application.autopsy && (
            <div className="mt-4 flex justify-center">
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
            />
          )}
        </>
      )}

      {/* Footer actions */}
      <div className="flex justify-between gap-3 mt-6 pt-4" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={onEdit}
            className="text-sm px-4 py-2 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-muted"
            style={{ border: "1px solid rgba(255,255,255,0.1)" }}
          >
            ✏ Edit
          </button>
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
              max={getLocalDateString()}
              onChange={(e) => setRejectDate(e.target.value)}
              className="text-sm rounded px-2 py-1 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-fog"
              style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(139,26,26,0.4)",
              }}
            />
          </label>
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
              disabled={!rejectDate}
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
}: {
  application: Application;
  ready: boolean;
  onResurrect: () => void;
}) {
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
      </div>
    </div>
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
