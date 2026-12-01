"use client";

import { useEffect, useState } from "react";
import { Modal } from "./Modal";
import { Flatline } from "@/components/ui/Flatline";
import type { FoundEmail } from "@/lib/gmail";
import {
  GmailAuthError,
  prepareGmailSignIn,
  revokeGmailToken,
  searchRejectionEmails,
  signInToGmail,
} from "@/lib/gmail";

/** A signed-in Gmail session for this visit: never saved anywhere */
export interface GmailSession {
  token: string;
  emails: FoundEmail[];
}

interface GmailModalProps {
  clientId: string;
  session: GmailSession | null;
  onSession: (session: GmailSession | null) => void;
  /** Ids of emails already examined this visit */
  handled: string[];
  onExamine: (email: FoundEmail) => void;
  onClose: () => void;
}

export function GmailModal({
  clientId,
  session,
  onSession,
  handled,
  onExamine,
  onClose,
}: GmailModalProps) {
  const [ready, setReady] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");

  // Load Google's sign-in early, so the click can open its window straight away
  useEffect(() => {
    if (session) return;
    let cancelled = false;
    prepareGmailSignIn(clientId)
      .then(() => !cancelled && setReady(true))
      .catch((err: Error) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [clientId, session]);

  async function scan(token: string) {
    setScanning(true);
    setError("");
    try {
      const emails = await searchRejectionEmails(token);
      onSession({ token, emails });
    } catch (err) {
      if (err instanceof GmailAuthError) onSession(null);
      setError(err instanceof Error ? err.message : "Gmail could not be searched. Try again.");
    } finally {
      setScanning(false);
    }
  }

  function connect() {
    setError("");
    // Straight from the click, or the browser blocks Google's window
    signInToGmail()
      .then((token) => scan(token))
      .catch((err: Error) => setError(err.message));
  }

  function disconnect() {
    if (session) revokeGmailToken(session.token);
    onSession(null);
  }

  const button =
    "text-sm px-4 py-2 rounded transition-all hover:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100";

  return (
    <Modal title="📬 Check Gmail for Rejections" onClose={onClose} wide initialFocusSelector="[data-autofocus]">
      {!session && (
        <div className="space-y-4 text-sm text-grave-fog">
          <p>
            Sign in with Google and the coroner searches the last 90 days of your mail for
            rejection emails, then lists them here. You choose which ones to examine.
          </p>
          <ul className="list-disc pl-5 space-y-1 text-grave-muted">
            <li>Read-only: the app can&apos;t send, change or delete anything.</li>
            <li>Your Google access stays in this browser tab and lasts an hour. Nothing is saved.</li>
            <li>Only an email you choose to examine is sent to the AI, like a pasted one.</li>
          </ul>
          <p
            className="text-xs px-3 py-2 rounded text-grave-gold"
            style={{ border: "1px solid rgba(200,168,75,0.4)" }}
          >
            ⚠ This connection is in Google&apos;s testing mode: only Google accounts the developer has
            added can sign in. Anyone can still use ✉ Paste Rejection Email.
          </p>
          <div className="flex justify-end">
            <button
              type="button"
              data-autofocus
              onClick={connect}
              disabled={!ready || scanning}
              className={`${button} text-grave-lift`}
              style={{ background: "rgba(124,92,191,0.25)", border: "1px solid rgba(124,92,191,0.6)" }}
            >
              {ready ? "Sign in with Google" : "Preparing Google sign-in…"}
            </button>
          </div>
        </div>
      )}

      {scanning && (
        <div className="text-center py-6" role="status">
          <p className="text-sm text-grave-muted">The coroner is searching your mail…</p>
          <Flatline />
        </div>
      )}

      {error && (
        <p
          className="mt-4 p-3 rounded text-sm text-grave-rise"
          style={{ background: "rgba(139,26,26,0.15)", border: "1px solid rgba(139,26,26,0.4)" }}
          role="alert"
        >
          {error}
        </p>
      )}

      {session && !scanning && (
        <div>
          <p className="text-sm text-grave-muted mb-4" role="status">
            {session.emails.length === 0
              ? "No rejection emails in the last 90 days. A quiet graveyard."
              : `${session.emails.length} possible rejection${session.emails.length === 1 ? "" : "s"} from the last 90 days. Examine one to add it to the graveyard.`}
          </p>
          <ul className="space-y-2">
            {session.emails.map((email, i) => {
              const done = handled.includes(email.id);
              return (
                <li
                  key={email.id}
                  className="flex items-start justify-between gap-3 p-3 rounded"
                  style={{
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.06)",
                  }}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-spooky text-grave-fog break-words">{email.subject}</div>
                    <div className="text-xs text-grave-muted break-words">
                      {email.from}
                      {email.date && ` · ${email.date}`}
                    </div>
                    {email.snippet && (
                      <div className="text-xs mt-1 italic text-grave-label line-clamp-2">{email.snippet}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    data-autofocus={i === 0 ? true : undefined}
                    onClick={() => onExamine(email)}
                    aria-label={done ? `Examine again: ${email.subject}` : `Examine: ${email.subject}`}
                    className={`${button} flex-shrink-0 ${done ? "text-grave-muted" : "text-grave-lift"}`}
                    style={{ border: "1px solid rgba(124,92,191,0.5)" }}
                  >
                    {done ? "↻ Examine again" : "🔬 Examine"}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex justify-between gap-3 mt-5">
            <button
              type="button"
              onClick={disconnect}
              className={`${button} text-grave-rise`}
              style={{ border: "1px solid rgba(139,26,26,0.4)" }}
            >
              Disconnect Gmail
            </button>
            <button
              type="button"
              onClick={() => scan(session.token)}
              className={`${button} text-grave-muted`}
              style={{ border: "1px solid rgba(255,255,255,0.1)" }}
            >
              🔄 Search again
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
