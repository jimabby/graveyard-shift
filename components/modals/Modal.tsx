"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  /** CSS selector for the element to focus on open; defaults to the first focusable */
  initialFocusSelector?: string;
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({ title, onClose, children, wide, initialFocusSelector }: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // The parent passes a new onClose on every render; keep the latest in a ref
  // so the key handler below can be set up once.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Focus once on open, and trap Tab inside the dialog (costume-polish Requirement 6).
  // Empty deps: re-running on re-render used to pull focus back to the × button.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const initial = initialFocusSelector
      ? dialog.querySelector<HTMLElement>(initialFocusSelector)
      : null;
    (initial ?? dialog.querySelector<HTMLElement>(FOCUSABLE))?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !dialog) return;
      // Read the focusable elements now: fields can appear after opening
      const focusable = dialog.querySelectorAll<HTMLElement>(FOCUSABLE);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
    // Runs once on mount by design; initialFocusSelector only matters at open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  function handleOverlayClick(e: React.MouseEvent) {
    if (e.target === overlayRef.current) onClose();
  }

  const content = (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      style={{ background: "rgba(2,2,8,0.85)", backdropFilter: "blur(4px)" }}
      onClick={handleOverlayClick}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative flex flex-col max-h-[90vh] overflow-hidden rounded-lg animate-rise ${
          wide ? "w-full max-w-3xl" : "w-full max-w-xl"
        }`}
        style={{
          background: "linear-gradient(to bottom, #0f0f1e, #0a0a16)",
          border: "1px solid rgba(124,92,191,0.3)",
          boxShadow:
            "0 25px 60px rgba(0,0,0,0.9), 0 0 40px rgba(124,92,191,0.1)",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 flex-shrink-0"
          style={{
            borderBottom: "1px solid rgba(255,255,255,0.06)",
            background: "rgba(255,255,255,0.02)",
          }}
        >
          <h2 className="font-spooky text-lg tracking-wide text-grave-moon">
            {title}
          </h2>
          <button
            onClick={onClose}
            className="text-xl leading-none w-8 h-8 flex items-center justify-center rounded transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-dim"
            aria-label="Close dialog"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
