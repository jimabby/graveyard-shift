"use client";

import type { Application, AppSettings } from "@/lib/types";
import { getLocalDateString, importData as parseImportFile } from "@/lib/types";
import { SAMPLE_APPLICATIONS } from "@/lib/sampleData";
import { db } from "@/lib/db";

interface ToolbarProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddNew: () => void;
  onToggleDashboard: () => void;
  dashboardOpen: boolean;
}

export function Toolbar({
  settings,
  onUpdateSettings,
  onAddNew,
  onToggleDashboard,
  dashboardOpen,
}: ToolbarProps) {
  async function loadSampleData() {
    const existing = await db.applications.count();
    if (existing > 0) {
      const confirmed = window.confirm(
        "Loading sample data will add 8 fictional applications to your existing data. Continue?"
      );
      if (!confirmed) return;
    }
    await db.applications.bulkAdd(SAMPLE_APPLICATIONS as Application[]);
  }

  async function exportData() {
    const apps = await db.applications.toArray();
    const json = JSON.stringify({ applications: apps }, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `graveyard-shift-${getLocalDateString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importData() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        // Validates every record and strips ids so Dexie assigns new ones
        const valid = parseImportFile(data);
        const skipped = data.applications.length - valid.length;
        if (valid.length === 0) {
          alert("No valid applications found in that file. Choose a file exported from Graveyard Shift.");
          return;
        }
        const confirmed = window.confirm(
          `Import ${valid.length} application${valid.length === 1 ? "" : "s"}?` +
            (skipped > 0 ? ` ${skipped} damaged record${skipped === 1 ? " was" : "s were"} skipped.` : "") +
            " They will be ADDED to your existing data."
        );
        if (!confirmed) return;
        await db.applications.bulkAdd(valid);
        alert("Import complete!");
      } catch (err) {
        alert(
          `The records crumbled to dust: ${err instanceof Error ? err.message : "unknown error"}. Choose a JSON file exported from Graveyard Shift.`
        );
      }
    };
    input.click();
  }

  return (
    <div
      className="fixed top-0 left-0 right-0 z-30 flex items-center justify-between gap-2 px-4 py-2"
      style={{
        background: "rgba(10,10,15,0.85)",
        backdropFilter: "blur(8px)",
        borderBottom: "1px solid rgba(255,255,255,0.05)",
      }}
      role="toolbar"
      aria-label="Application toolbar"
    >
      {/* Left: brand */}
      <span
        className="font-spooky text-sm tracking-widest hidden sm:block"
        style={{ color: "#8888a8" }}
      >
        ☽ Graveyard Shift
      </span>

      {/* Right: actions */}
      <div className="flex items-center gap-2 ml-auto flex-wrap">
        <ToolbarButton onClick={onAddNew} label="+ New Application" primary />

        <ToolbarButton
          onClick={onToggleDashboard}
          label={dashboardOpen ? "🪦 Graveyard" : "📊 Dashboard"}
        />

        <ToolbarButton onClick={loadSampleData} label="🌱 Load Demo" />

        <ToolbarButton onClick={exportData} label="⬇ Export" />
        <ToolbarButton onClick={importData} label="⬆ Import" />

        {/* Ghost threshold */}
        <label
          className="flex items-center gap-1.5 text-xs cursor-pointer"
          style={{ color: "#8888a8" }}
        >
          <span className="hidden md:inline">👻 Ghost after</span>
          <input
            type="number"
            min={1}
            max={365}
            value={settings.ghostThresholdDays}
            onChange={(e) =>
              onUpdateSettings({ ghostThresholdDays: Number(e.target.value) })
            }
            className="w-12 px-1.5 py-1 text-xs rounded text-center bg-white/5 border border-white/10 focus:outline-none focus:ring-1 focus:ring-grave-glow"
            style={{ color: "#a8a8c8" }}
            aria-label="Days of silence before an application becomes a ghost"
          />
          <span className="hidden md:inline">days</span>
        </label>
      </div>
    </div>
  );
}

function ToolbarButton({
  onClick,
  label,
  primary,
}: {
  onClick: () => void;
  label: string;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className="text-xs px-3 py-1.5 rounded transition-all duration-150 hover:scale-105 focus-visible:scale-105 whitespace-nowrap"
      style={
        primary
          ? {
              background: "rgba(124,92,191,0.25)",
              border: "1px solid rgba(124,92,191,0.5)",
              color: "#c8a8ff",
            }
          : {
              background: "transparent",
              border: "1px solid rgba(255,255,255,0.1)",
              color: "#7878a8",
            }
      }
    >
      {label}
    </button>
  );
}
