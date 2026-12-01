"use client";

import { useState } from "react";
import { Modal } from "./Modal";
import { DeleteButton } from "@/components/ui/DeleteButton";
import type { Application } from "@/lib/types";
import { daysSince } from "@/lib/types";

interface GhostModalProps {
  application: Application;
  onClose: () => void;
  onDraftFollowUp: () => Promise<void>;
  onMarkAlive: () => void;
  onBury: () => void;
  onDelete?: () => void;
}

export function GhostModal({
  application,
  onClose,
  onDraftFollowUp,
  onMarkAlive,
  onBury,
  onDelete,
}: GhostModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  const [daysSilent] = useState(() => daysSince(application.lastUpdated));

  async function handleDraft() {
    setLoading(true);
    setError("");
    try {
      await onDraftFollowUp();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      title={`👻 ${application.company} — The Wandering Ghost`}
      onClose={onClose}
    >
      <div className="text-center py-4">
        <div className="text-5xl mb-3 animate-ghost-float" aria-hidden="true">
          👻
        </div>
        <h3 className="text-lg font-spooky mb-1 text-grave-ghost">{application.role}</h3>
        <p className="text-sm mb-1 text-grave-subtle">{application.company}</p>
        <p className="text-sm text-grave-muted">
          Silent for <span className="text-grave-ghost">{daysSilent} days</span>
        </p>
        <p className="text-xs mt-2 italic max-w-xs mx-auto text-grave-subtle">
          This application has not been updated in a while. It wanders the
          graveyard, neither alive nor dead.
        </p>
      </div>

      {/* Shown for a first draft and a failed redraft alike */}
      {error && (
        <div
          className="mt-5 p-3 rounded text-xs text-grave-rise"
          style={{
            background: "rgba(139,26,26,0.15)",
            border: "1px solid rgba(139,26,26,0.4)",
          }}
          role="alert"
        >
          {error}
        </div>
      )}

      {/* Follow-up draft */}
      {application.ghostFollowUpDraft ? (
        <div
          className="mt-5 p-4 rounded"
          style={{
            background: "rgba(168,184,216,0.08)",
            border: "1px solid rgba(168,184,216,0.2)",
          }}
        >
          <h4 className="text-xs font-spooky tracking-wide mb-2 text-grave-muted">
            ✉ Drafted Follow-up
          </h4>
          <pre
            className="text-xs whitespace-pre-wrap leading-relaxed text-grave-ghost"
            style={{ fontFamily: "inherit" }}
          >
            {application.ghostFollowUpDraft}
          </pre>
          <div className="mt-3 flex gap-2 justify-end">
            <button
              onClick={() => {
                navigator.clipboard
                  .writeText(application.ghostFollowUpDraft ?? "")
                  .then(() => setCopyState("copied"))
                  .catch(() => setCopyState("failed"))
                  .finally(() => setTimeout(() => setCopyState("idle"), 2500));
              }}
              className="text-xs px-3 py-1.5 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-muted"
              style={{ border: "1px solid rgba(168,184,216,0.3)" }}
            >
              <span aria-live="polite">
                {copyState === "copied"
                  ? "✓ Copied"
                  : copyState === "failed"
                    ? "Copy failed: select the text and copy it"
                    : "📋 Copy"}
              </span>
            </button>
            <button
              onClick={handleDraft}
              disabled={loading}
              className="text-xs px-3 py-1.5 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow disabled:opacity-50 text-grave-muted"
              style={{ border: "1px solid rgba(168,184,216,0.3)" }}
            >
              {loading ? "✍ Redrafting…" : "🔄 Redraft"}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-5 text-center">
          <button
            onClick={handleDraft}
            disabled={loading}
            className="px-5 py-2.5 text-sm font-spooky rounded transition-all duration-200 hover:scale-105 focus-visible:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow disabled:opacity-50 text-grave-ghost"
            style={{
              background: "rgba(168,184,216,0.1)",
              border: "1px solid rgba(168,184,216,0.3)",
            }}
          >
            {loading ? "✍ Drafting…" : "✉ Draft Follow-up Email"}
          </button>
        </div>
      )}

      {/* Actions */}
      <div
        className="mt-6 pt-4 flex flex-col sm:flex-row gap-3 justify-center"
        style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}
      >
        <button
          onClick={onMarkAlive}
          className="flex-1 py-2.5 text-sm font-spooky rounded transition-all duration-150 hover:scale-105 focus-visible:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-alive"
          style={{
            background: "rgba(74,138,90,0.15)",
            border: "1px solid rgba(74,138,90,0.4)",
          }}
        >
          💚 Still Alive — Reset timer
        </button>
        <button
          onClick={onBury}
          className="flex-1 py-2.5 text-sm font-spooky rounded transition-all duration-150 hover:scale-105 focus-visible:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-reject"
          style={{
            background: "rgba(139,26,26,0.15)",
            border: "1px solid rgba(139,26,26,0.4)",
          }}
        >
          🪦 Bury It
        </button>
      </div>
      {onDelete && (
        <div className="mt-4 flex justify-center">
          <DeleteButton
            label={`${application.role} at ${application.company}`}
            onDelete={onDelete}
          />
        </div>
      )}
    </Modal>
  );
}
