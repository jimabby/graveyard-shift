"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { nextAvailableStep, type TourStep } from "@/lib/tour";
import { useReducedMotion } from "@/lib/useReducedMotion";

const ANCHOR_WAIT_MS = 1500;
const PAD = 8;
const GAP = 16;
const NARROW = 640;
const CARD_MAX_WIDTH = 384;
const EDGE = 12;

function findAnchor(anchor: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tour="${anchor}"]`);
}

const isPresent = (anchor: string) => !!findAnchor(anchor);

const buttonBase =
  "px-4 py-2 text-base font-body rounded hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-grave-glow disabled:opacity-40 disabled:hover:bg-transparent";

export function CoronerTour({ steps, onEnd }: { steps: TourStep[]; onEnd: () => void }) {
  const reduced = useReducedMotion();
  const titleId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const onEndRef = useRef(onEnd);

  // `target` is the step being waited for; `index` is the step on show (null while resolving).
  const [target, setTarget] = useState<{ step: number; direction: 1 | -1 }>({ step: 0, direction: 1 });
  const [index, setIndex] = useState<number | null>(null);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1024, height: 768 });
  const [cardHeight, setCardHeight] = useState(0);

  useEffect(() => {
    onEndRef.current = onEnd;
  }, [onEnd]);

  // Resolve the target step: wait for its anchor, then skip on if it never appears.
  useEffect(() => {
    const { step, direction } = target;
    if (step < 0 || step >= steps.length) {
      onEndRef.current();
      return;
    }
    const start = performance.now();
    let frame = 0;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const el = findAnchor(steps[step].anchor);
      if (el) {
        el.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
        setAnchorEl(el);
        setIndex(step);
        return;
      }
      if (performance.now() - start < ANCHOR_WAIT_MS) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const next = nextAvailableStep(steps, step, direction, isPresent);
      if (next === null) onEndRef.current();
      else setTarget({ step: next, direction });
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [target, steps, reduced]);

  const measure = useCallback(() => {
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    if (anchorEl) setRect(anchorEl.getBoundingClientRect());
  }, [anchorEl]);

  // Measure now, and again whenever the page moves or resizes.
  useEffect(() => {
    const frame = requestAnimationFrame(measure);
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("scroll", measure, { passive: true, capture: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, { capture: true });
    };
  }, [measure]);

  useLayoutEffect(() => {
    const h = cardRef.current?.offsetHeight ?? 0;
    if (h !== cardHeight) setCardHeight(h);
  }, [cardHeight, index, viewport.width]);

  // Focus Next on every step.
  useEffect(() => {
    if (index !== null) nextRef.current?.focus({ preventScroll: true });
  }, [index]);

  // Escape ends the tour; Tab and Shift+Tab stay inside the card.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onEndRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const card = cardRef.current;
      if (!card) return;
      const items = Array.from(card.querySelectorAll<HTMLButtonElement>("button:not([disabled])"));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!card.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const step = index !== null ? steps[index] : null;
  const hasPrevious = index !== null && nextAvailableStep(steps, index, -1, isPresent) !== null;
  const hasNext = index !== null && nextAvailableStep(steps, index, 1, isPresent) !== null;

  const go = (direction: 1 | -1) => {
    if (index === null) return;
    const next = nextAvailableStep(steps, index, direction, isPresent);
    if (next === null) onEndRef.current();
    else setTarget({ step: next, direction });
  };

  const docked = viewport.width < NARROW;
  let cardStyle: React.CSSProperties = {};
  if (!docked && rect) {
    const width = Math.min(CARD_MAX_WIDTH, viewport.width - EDGE * 2);
    const below = rect.bottom + PAD + GAP + cardHeight < viewport.height;
    const top = below
      ? rect.bottom + PAD + GAP
      : Math.max(EDGE, rect.top - PAD - GAP - cardHeight);
    const left = Math.max(EDGE, Math.min(rect.left, viewport.width - width - EDGE));
    cardStyle = { top, left, width };
  }

  return (
    <>
      <div className="fixed inset-0 z-40" aria-hidden="true" />
      {rect && (
        <div
          aria-hidden="true"
          className={`fixed z-40 rounded-lg pointer-events-none ${reduced ? "" : "transition-all duration-300"}`}
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: "0 0 0 9999px rgba(5,5,10,0.72), 0 0 24px rgba(200,168,75,0.35)",
          }}
        />
      )}
      {step && index !== null && (
        <div
          ref={cardRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className={`fixed z-40 max-w-sm bg-grave-bg rounded-lg p-5 ${docked ? "inset-x-3 bottom-3" : ""}`}
          style={{ ...cardStyle, border: "1px solid rgba(200,168,75,0.5)" }}
        >
          <h2 id={titleId} className="font-spooky text-xl text-grave-gold mb-2">
            {step.title}
          </h2>
          <p className="font-body text-base leading-relaxed text-grave-fog mb-3">{step.text}</p>
          <p className="text-base text-grave-muted mb-4">
            Step {index + 1} of {steps.length}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={!hasPrevious}
              className={`${buttonBase} text-grave-moon`}
              style={{ border: "1px solid rgba(168,184,216,0.3)" }}
            >
              Back
            </button>
            <button
              ref={nextRef}
              type="button"
              onClick={() => go(1)}
              className={`${buttonBase} text-grave-gold`}
              style={{ border: "1px solid rgba(200,168,75,0.5)", background: "rgba(200,168,75,0.1)" }}
            >
              {hasNext ? "Next" : "Finish"}
            </button>
            <button
              type="button"
              onClick={() => onEndRef.current()}
              className={`${buttonBase} ml-auto text-grave-muted`}
            >
              End the tour
            </button>
          </div>
        </div>
      )}
    </>
  );
}
