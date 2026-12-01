"use client";

import { useId, useState } from "react";
import type { AiProvider, Application, AppSettings } from "@/lib/types";
import { getLocalDateString, importData as parseImportFile } from "@/lib/types";
import { SAMPLE_APPLICATIONS } from "@/lib/sampleData";
import { db } from "@/lib/db";
import { setSoundEnabled } from "@/lib/sound";

interface ToolbarProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddNew: () => void;
  onPasteEmail: () => void;
  /** Absent when no Google client ID is configured: the button is hidden */
  onCheckGmail?: () => void;
  onToggleDashboard: () => void;
  dashboardOpen: boolean;
}

/** Button label and key-format hint per provider (bring-your-own-key design) */
const PROVIDERS: { id: AiProvider; label: string; placeholder: string }[] = [
  { id: "anthropic", label: "Anthropic", placeholder: "sk-ant-… (Anthropic)" },
  { id: "openai", label: "ChatGPT", placeholder: "sk-… (OpenAI)" },
  { id: "gemini", label: "Gemini", placeholder: "AIza… (Google AI Studio)" },
  { id: "deepseek", label: "DeepSeek", placeholder: "sk-… (DeepSeek)" },
];

const providerLabel = (id: AiProvider | undefined) =>
  PROVIDERS.find((p) => p.id === id)?.label ?? "Anthropic";

export function Toolbar({
  settings,
  onUpdateSettings,
  onAddNew,
  onPasteEmail,
  onCheckGmail,
  onToggleDashboard,
  dashboardOpen,
}: ToolbarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const panelId = useId();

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
      className="fixed top-0 left-0 right-0 z-30"
      style={{
        background: "rgba(10,10,15,0.85)",
        backdropFilter: "blur(8px)",
        borderBottom: "1px solid rgba(255,255,255,0.05)",
      }}
    >
      <div
        className="flex items-center justify-between gap-2 px-4 py-2"
        role="toolbar"
        aria-label="Application toolbar"
      >
        {/* Left: brand */}
        <span className="font-spooky text-sm tracking-widest hidden sm:block text-grave-muted">
          ☽ Graveyard Shift
        </span>

        {/* Right: actions */}
        <div className="flex items-center gap-2 ml-auto flex-wrap">
          <ToolbarButton onClick={onAddNew} label="+ New Application" primary />
          <ToolbarButton onClick={onPasteEmail} label="✉ Paste Rejection Email" />
          {onCheckGmail && <ToolbarButton onClick={onCheckGmail} label="📬 Check Gmail" />}

          <ToolbarButton
            onClick={onToggleDashboard}
            label={dashboardOpen ? "🪦 Graveyard" : "📊 Dashboard"}
          />

          <ToolbarButton onClick={loadSampleData} label="🌱 Load Demo" />

          <ToolbarButton onClick={exportData} label="⬇ Export" />
          <ToolbarButton onClick={importData} label="⬆ Import" />

          <ToolbarButton
            onClick={() => setSettingsOpen((v) => !v)}
            label="⚙ Settings"
            expanded={settingsOpen}
            controls={panelId}
          />

          {/* Music and sound effects: off by default (spooky-ui.md). Switched in
              the click itself, because browsers only start audio on a gesture. */}
          <ToolbarButton
            onClick={() => {
              const next = !settings.soundEnabled;
              setSoundEnabled(next);
              onUpdateSettings({ soundEnabled: next });
            }}
            label={settings.soundEnabled ? "🔊 Sound on" : "🔇 Sound off"}
            pressed={settings.soundEnabled}
          />

          {/* Ghost threshold */}
          <label className="flex items-center gap-1.5 text-xs cursor-pointer text-grave-muted">
            <span className="hidden md:inline">👻 Ghost after</span>
            <input
              type="number"
              min={1}
              max={365}
              value={settings.ghostThresholdDays}
              onChange={(e) =>
                onUpdateSettings({ ghostThresholdDays: Number(e.target.value) })
              }
              className="w-12 px-1.5 py-1 text-xs rounded text-center bg-white/5 border border-white/10 focus:outline-none focus:ring-1 focus:ring-grave-glow text-grave-label"
              aria-label="Days of silence before an application becomes a ghost"
            />
            <span className="hidden md:inline">days</span>
          </label>
        </div>
      </div>

      {settingsOpen && (
        <SettingsPanel id={panelId} settings={settings} onUpdateSettings={onUpdateSettings} />
      )}
    </div>
  );
}

/** Provider and own-key settings (bring-your-own-key Requirement 2) */
function SettingsPanel({
  id,
  settings,
  onUpdateSettings,
}: {
  id: string;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}) {
  // Mounted each time the panel opens, so the drafts start from the saved settings
  const [draftProvider, setDraftProvider] = useState<AiProvider>(
    settings.aiProvider ?? "anthropic"
  );
  const [draftKey, setDraftKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const keyInputId = useId();

  const storedKey = settings.userApiKey;
  const meta = PROVIDERS.find((p) => p.id === draftProvider) ?? PROVIDERS[0];
  // Show a hint of the saved key, never the key itself
  const placeholder =
    storedKey && draftProvider === settings.aiProvider
      ? `${storedKey.slice(0, 6)}… (saved)`
      : meta.placeholder;

  function chooseProvider(provider: AiProvider) {
    if (provider === draftProvider) return;
    setDraftProvider(provider);
    setDraftKey(""); // the old key is probably wrong for the new provider
  }

  function saveKey() {
    const key = draftKey.trim();
    if (!key) return;
    onUpdateSettings({ aiProvider: draftProvider, userApiKey: key });
    setDraftKey("");
    setShowKey(false);
  }

  function forgetKey() {
    onUpdateSettings({ aiProvider: draftProvider, userApiKey: undefined });
    setDraftKey("");
  }

  const smallButton =
    "text-xs px-3 py-1.5 rounded transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow disabled:opacity-40 disabled:cursor-not-allowed";

  return (
    <div
      id={id}
      role="region"
      aria-label="AI settings"
      className="px-4 py-4 font-body"
      style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}
    >
      <div className="max-w-2xl ml-auto space-y-3">
        <div>
          <div className="text-xs font-spooky tracking-wide mb-1.5 text-grave-label" id={`${id}-provider`}>
            AI provider
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`${id}-provider`}>
            {PROVIDERS.map((p) => {
              const active = p.id === draftProvider;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => chooseProvider(p.id)}
                  aria-pressed={active}
                  className={`text-xs px-3 py-1.5 rounded-full transition-all focus-visible:ring-2 focus-visible:ring-grave-glow ${
                    active ? "text-grave-lift" : "text-grave-muted hover:text-grave-label"
                  }`}
                  style={{
                    background: active ? "rgba(124,92,191,0.25)" : "transparent",
                    border: `1px solid ${active ? "rgba(124,92,191,0.6)" : "rgba(255,255,255,0.1)"}`,
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor={keyInputId}
            className="block text-xs font-spooky tracking-wide mb-1.5 text-grave-label"
          >
            API key
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id={keyInputId}
              type={showKey ? "text" : "password"}
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveKey();
              }}
              placeholder={placeholder}
              autoComplete="off"
              spellCheck={false}
              className="flex-1 min-w-48 px-3 py-1.5 text-sm rounded bg-white/5 border border-white/10 placeholder-grave-dim text-grave-fog focus:outline-none focus-visible:ring-2 focus-visible:ring-grave-glow"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-pressed={showKey}
              className={`${smallButton} text-grave-muted`}
              style={{ border: "1px solid rgba(255,255,255,0.1)" }}
            >
              {showKey ? "Hide" : "Show"}
            </button>
            <button
              type="button"
              onClick={saveKey}
              disabled={!draftKey.trim()}
              className={`${smallButton} text-grave-lift`}
              style={{
                background: "rgba(124,92,191,0.25)",
                border: "1px solid rgba(124,92,191,0.5)",
              }}
            >
              Save key
            </button>
            {storedKey && (
              <button
                type="button"
                onClick={forgetKey}
                className={`${smallButton} text-grave-rise`}
                style={{ border: "1px solid rgba(139,26,26,0.4)" }}
              >
                Forget key
              </button>
            )}
          </div>
        </div>

        <p className="text-xs text-grave-muted" role="status">
          {storedKey
            ? `Using your own ${providerLabel(settings.aiProvider)} key. It is kept only in this browser and sent, through this app's server, to ${providerLabel(settings.aiProvider)} with each AI request; the server never stores it.`
            : "Using the app's shared server key."}
        </p>
      </div>
    </div>
  );
}

function ToolbarButton({
  onClick,
  label,
  primary,
  expanded,
  controls,
  pressed,
}: {
  onClick: () => void;
  label: string;
  primary?: boolean;
  expanded?: boolean;
  controls?: string;
  pressed?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-expanded={expanded}
      aria-controls={controls}
      aria-pressed={pressed}
      className={`text-xs px-3 py-1.5 rounded transition-all duration-150 hover:scale-105 focus-visible:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow whitespace-nowrap ${
        primary ? "text-grave-lift" : "text-grave-muted"
      }`}
      style={
        primary
          ? {
              background: "rgba(124,92,191,0.25)",
              border: "1px solid rgba(124,92,191,0.5)",
            }
          : {
              background: "transparent",
              border: "1px solid rgba(255,255,255,0.1)",
            }
      }
    >
      {label}
    </button>
  );
}
