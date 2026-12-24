"use client";

import { useSyncExternalStore, type ReactNode } from "react";

// Next serves static HTML before client event handlers are installed.
// Keep controls inert during that interval and avoid losing early form input.
const subscribe = () => () => {};
const ready = () => true;
const waiting = () => false;

export function Interactive({ children, label }: { children: ReactNode; label: string }) {
  const hydrated = useSyncExternalStore(subscribe, ready, waiting);
  return (
    <fieldset disabled={!hydrated} aria-busy={!hydrated} aria-label={label} className="min-w-0">
      {!hydrated && <p role="status" className="gs-hint">Loading controls…</p>}
      {children}
    </fieldset>
  );
}
