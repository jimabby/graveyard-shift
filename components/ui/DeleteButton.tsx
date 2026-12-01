"use client";

import { useState } from "react";

/** Two-step delete: the first click asks, the second click deletes */
export function DeleteButton({
  label,
  onDelete,
}: {
  /** What is being deleted, for screen readers, e.g. "Data Scientist at Phantom Analytics" */
  label: string;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  const buttonCls =
    "text-sm px-4 py-2 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow";
  const dangerStyle = { border: "1px solid rgba(139,26,26,0.4)", color: "#e08080" };

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className={buttonCls}
        style={dangerStyle}
        aria-label={`Delete ${label}`}
      >
        🗑 Delete
      </button>
    );
  }

  return (
    <span className="flex items-center gap-2" role="group" aria-label="Confirm delete">
      <span className="text-xs" style={{ color: "#e08080" }}>
        Erase it from the records forever?
      </span>
      <button
        type="button"
        onClick={onDelete}
        className={buttonCls}
        style={{ ...dangerStyle, background: "rgba(139,26,26,0.25)" }}
        autoFocus
      >
        Yes, delete
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className={buttonCls}
        style={{ border: "1px solid rgba(255,255,255,0.1)", color: "#8888a8" }}
      >
        Keep
      </button>
    </span>
  );
}
