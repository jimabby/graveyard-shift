"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { playChisel } from "@/lib/sound";

/**
 * Text carved in letter by letter, with a chisel's tap every few letters when
 * sound is on. The whole text holds its space from the start, so nothing
 * shifts, and screen readers get it at once. It waits while `paused` (a
 * dialog is open in front of it) and simply appears under reduced motion.
 * Give it a `key` of the text, so new words are carved afresh.
 */
export function CarvedText({ text, paused = false }: { text: string; paused?: boolean }) {
  const reducedMotion = useReducedMotion();
  const [carved, setCarved] = useState(0);
  const done = reducedMotion || carved >= text.length;

  useEffect(() => {
    if (done || paused) return;
    const timer = window.setTimeout(() => {
      if (carved % 3 === 0 && text[carved] !== " ") playChisel();
      setCarved(carved + 1);
    }, 70);
    return () => window.clearTimeout(timer);
  }, [carved, done, paused, text]);

  if (done) return <>{text}</>;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, Math.max(0, carved - 1))}
        {/* The letter under the chisel glows for a moment */}
        <span className="text-grave-gold" style={{ textShadow: "0 0 6px #c8a84b" }}>
          {text.slice(Math.max(0, carved - 1), carved)}
        </span>
        <span className="invisible">{text.slice(carved)}</span>
      </span>
    </>
  );
}
