"use client";

import { useState } from "react";
import { Modal } from "./Modal";
import type { Application } from "@/lib/types";

interface ResurrectionModalProps {
  grave: Application;
  onConfirm: (checklist: boolean[]) => void;
  onCancel: () => void;
}

export function ResurrectionModal({
  grave,
  onConfirm,
  onCancel,
}: ResurrectionModalProps) {
  const plan = grave.autopsy?.preventionPlan ?? [];
  const [checked, setChecked] = useState<boolean[]>(
    plan.map(() => false)
  );

  function toggle(i: number) {
    setChecked((prev) => {
      const next = [...prev];
      next[i] = !next[i];
      return next;
    });
  }

  return (
    <Modal title="☽ Resurrection Ritual" onClose={onCancel}>
      <div className="text-center mb-5">
        <div className="text-4xl mb-2" aria-hidden="true">
          ✨
        </div>
        <h3 className="font-spooky text-base" style={{ color: "#c8a8ff" }}>
          {grave.company} — {grave.role}
        </h3>
        <p className="text-xs mt-1 italic" style={{ color: "#7878a8" }}>
          Before you rise, review the coroner&apos;s prevention plan.
          <br />
          The lessons of the dead guide the living.
        </p>
      </div>

      {plan.length > 0 ? (
        <div
          className="space-y-3 mb-5"
          role="group"
          aria-label="Prevention plan checklist"
        >
          {plan.map((item, i) => (
            <label
              key={i}
              className={`flex items-start gap-3 p-3 rounded cursor-pointer transition-colors duration-150 ${
                checked[i] ? "opacity-70" : ""
              }`}
              style={{
                background: checked[i]
                  ? "rgba(74,138,90,0.1)"
                  : "rgba(255,255,255,0.03)",
                border: `1px solid ${
                  checked[i]
                    ? "rgba(74,138,90,0.3)"
                    : "rgba(255,255,255,0.06)"
                }`,
              }}
            >
              <div className="mt-0.5 flex-shrink-0">
                <div
                  className={`w-5 h-5 rounded flex items-center justify-center text-xs transition-colors duration-150 ${
                    checked[i] ? "" : ""
                  }`}
                  style={{
                    background: checked[i]
                      ? "rgba(74,138,90,0.4)"
                      : "rgba(255,255,255,0.05)",
                    border: `1px solid ${
                      checked[i]
                        ? "rgba(74,138,90,0.6)"
                        : "rgba(255,255,255,0.1)"
                    }`,
                  }}
                  aria-hidden="true"
                >
                  {checked[i] ? "✓" : ""}
                </div>
              </div>
              <input
                type="checkbox"
                checked={checked[i]}
                onChange={() => toggle(i)}
                className="sr-only"
                aria-label={item}
              />
              <span
                className={`text-sm ${
                  checked[i] ? "line-through" : ""
                }`}
                style={{ color: checked[i] ? "#6a7a6a" : "#c8c8d8" }}
              >
                {item}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <p className="text-center text-sm mb-5" style={{ color: "#7878a8" }}>
          No prevention plan on file. The past offers no guidance — tread carefully.
        </p>
      )}

      <div className="flex gap-3">
        <button
          onClick={onCancel}
          className="flex-1 py-2.5 text-sm rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow"
          style={{
            border: "1px solid rgba(255,255,255,0.1)",
            color: "#8888a8",
          }}
        >
          Not Yet
        </button>
        <button
          onClick={() => onConfirm(checked)}
          className="flex-1 py-2.5 text-sm font-spooky rounded transition-all duration-200 hover:scale-105 focus-visible:scale-105"
          style={{
            background: "rgba(124,92,191,0.25)",
            border: "1px solid rgba(124,92,191,0.6)",
            color: "#c8a8ff",
          }}
        >
          ☽ Rise Again
        </button>
      </div>
    </Modal>
  );
}
