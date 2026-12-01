"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Modal } from "./Modal";
import { Flatline } from "@/components/ui/Flatline";
import type { Application, NewApplicationFields, ParsedRejection } from "@/lib/types";
import {
  buildIntakeInitialValues,
  findMatchingActiveApplication,
  getLocalDateString,
} from "@/lib/types";

interface RejectionIntakeModalProps {
  applications: Application[];
  onClose: () => void;
  /** Sends the email to /api/parse-rejection (page.tsx adds the user's AI key) */
  onParse: (email: string) => Promise<ParsedRejection>;
  onMarkRejected: (app: Application, date: string, rejectionEmail?: string) => void;
  onCreateNew: (
    initialValues: Partial<NewApplicationFields>,
    pastedEmail: string,
    confidence: ParsedRejection["confidence"]
  ) => void;
  /** An email to start with, e.g. one chosen from Gmail; it is examined straight away */
  initialEmail?: string;
}

/**
 * Paste a rejection email; the coroner reads it, then either offers to close a
 * matching Active application or opens a prefilled form (rejection-email-intake spec).
 * Nothing is saved here.
 */
export function RejectionIntakeModal({
  applications,
  onClose,
  onParse,
  onMarkRejected,
  onCreateNew,
  initialEmail,
}: RejectionIntakeModalProps) {
  const [email, setEmail] = useState(initialEmail ?? "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(initialEmail));
  const [found, setFound] = useState<{
    parsed: ParsedRejection;
    match: Application;
    values: Partial<NewApplicationFields>;
  } | null>(null);
  const textareaId = useId();
  const autoStarted = useRef(false);

  /** Reads the email, then shows the match or hands over a prefilled form */
  async function readEmail(text: string) {
    try {
      const parsed = await onParse(text);
      const values = buildIntakeInitialValues(parsed, text, getLocalDateString());
      const match = findMatchingActiveApplication(parsed.company, applications);
      if (match) {
        setFound({ parsed, match, values });
      } else {
        onCreateNew(values, text, parsed.confidence);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "The coroner's quill ran dry. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // An email chosen from Gmail is examined at once (once, even in Strict Mode)
  useEffect(() => {
    if (initialEmail && !autoStarted.current) {
      autoStarted.current = true;
      void readEmail(initialEmail);
    }
    // Runs once on open by design
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function examine(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setError("The coroner requires a specimen. Paste the rejection email first.");
      return;
    }
    setError("");
    setLoading(true);
    void readEmail(email);
  }

  if (found) {
    const { parsed, match, values } = found;
    return (
      // key: a fresh dialog, so focus moves to its first button instead of being lost
      <Modal key="found" title="✉ A Familiar Spirit" onClose={onClose}>
        <ConfidenceNote confidence={parsed.confidence} />
        <p className="mt-4 text-sm text-grave-fog">
          A ghost already walks these grounds — <strong>{match.role}</strong> at{" "}
          <strong>{match.company}</strong> is still marked Active. Shall we lay it to
          rest, or open a new grave?
        </p>
        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => {
              onMarkRejected(match, values.rejectionDate ?? getLocalDateString(), email);
              onClose();
            }}
            aria-label={`Mark ${match.role} at ${match.company} as rejected`}
            className="flex-1 py-2.5 text-sm font-spooky rounded transition-all hover:scale-105 focus-visible:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-rise"
            style={{
              background: "rgba(139,26,26,0.2)",
              border: "1px solid rgba(139,26,26,0.5)",
            }}
          >
            🪦 Mark this one as Rejected
          </button>
          <button
            type="button"
            onClick={() => onCreateNew(values, email, parsed.confidence)}
            className="flex-1 py-2.5 text-sm font-spooky rounded transition-all hover:scale-105 focus-visible:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-lift"
            style={{
              background: "rgba(124,92,191,0.2)",
              border: "1px solid rgba(124,92,191,0.5)",
            }}
          >
            ✦ Create a new grave anyway
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal key="input" title="✉ Paste Rejection Email" onClose={onClose} initialFocusSelector="textarea">
      <form onSubmit={examine} noValidate>
        <label
          htmlFor={textareaId}
          className="block text-xs mb-1.5 font-spooky tracking-wide text-grave-label"
        >
          Paste rejection email
        </label>
        <textarea
          id={textareaId}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          readOnly={loading}
          rows={10}
          autoFocus
          aria-required="true"
          aria-describedby={`${textareaId}-help`}
          placeholder="Paste the death notice here — the coroner will extract the evidence."
          className="w-full px-3 py-2 text-sm rounded bg-white/5 border border-white/10 resize-y placeholder-grave-dim text-grave-fog focus:outline-none focus-visible:ring-2 focus-visible:ring-grave-glow"
        />
        <p id={`${textareaId}-help`} className="mt-1 text-xs text-grave-muted">
          The coroner reads the company, role, stage and date. You check them before
          anything is saved.
        </p>

        {error && (
          <p
            className="mt-3 p-3 rounded text-sm text-grave-rise"
            style={{
              background: "rgba(139,26,26,0.15)",
              border: "1px solid rgba(139,26,26,0.4)",
            }}
            role="alert"
          >
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3 mt-5">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-label"
            style={{ border: "1px solid rgba(255,255,255,0.1)" }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || email.length === 0}
            className="px-5 py-2.5 text-sm rounded font-spooky tracking-wide transition-all hover:scale-105 focus-visible:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 text-grave-lift"
            style={{
              background: "rgba(124,92,191,0.25)",
              border: "1px solid rgba(124,92,191,0.6)",
            }}
          >
            {loading ? "⏳ The coroner examines…" : "🔬 Examine"}
          </button>
        </div>
        {loading && <Flatline />}
      </form>
    </Modal>
  );
}

/** How far to trust the prefill (rejection-email-intake design, "Confidence display") */
export function ConfidenceNote({
  confidence,
}: {
  confidence: ParsedRejection["confidence"];
}) {
  const note = {
    high: {
      text: "✦ The coroner is confident in this reading.",
      className: "text-grave-alive",
      border: "rgba(74,138,90,0.5)",
    },
    medium: {
      text: "⚠ Verify the details — some evidence was unclear.",
      className: "text-grave-gold",
      border: "rgba(200,168,75,0.5)",
    },
    low: {
      text: "✗ The email was ambiguous. Please fill in the fields yourself.",
      className: "text-grave-rise",
      border: "rgba(139,26,26,0.6)",
    },
  }[confidence];

  return (
    <p
      role="status"
      className={`text-xs px-3 py-2 rounded ${note.className}`}
      style={{ border: `1px solid ${note.border}`, background: "rgba(255,255,255,0.02)" }}
    >
      {note.text}
    </p>
  );
}
