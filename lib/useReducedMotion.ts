"use client";

import { useSyncExternalStore } from "react";

// Whether the user's system asks for reduced motion, kept in step as it changes.
// The server snapshot says yes, so nothing animates before the browser answers.

const query = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(query);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => true
  );
}
