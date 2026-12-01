"use client";

/**
 * An ECG trace that beats twice, then flatlines: shown while the coroner
 * examines (an AI request is running). Decorative; the button text says
 * what is happening. Stops under prefers-reduced-motion like every animation.
 */
export function Flatline() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 32"
      className="mx-auto mt-3 w-48 h-6 text-grave-alive"
      fill="none"
    >
      <path
        d="M0 18 H50 L58 18 L64 4 L72 30 L78 14 L84 18 H120 L126 18 L131 9 L137 25 L142 18 H240"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray="240"
        className="animate-ecg"
        style={{ filter: "drop-shadow(0 0 3px currentColor)" }}
      />
    </svg>
  );
}
