"use client";

import { useId, useState } from "react";
import type { AiProvider, Application, AppSettings } from "@/lib/types";
import { importData as parseImportFile, parseGhostThreshold, unbackedCount } from "@/lib/types";
import { downloadBackup } from "@/lib/backup";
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
    const lastId = await db.applications.bulkAdd(SAMPLE_APPLICATIONS as Application[]);
    // Demo data can be loaded again at any time, so it never needs a backup reminder
    if (existing === 0 && typeof lastId === "number") {
      onUpdateSettings({ lastBackupMaxId: lastId });
    }
  }

  async function exportData() {
    const maxId = await downloadBackup();
    onUpdateSettings({ lastBackupMaxId: maxId, lastBackupAt: new Date().toISOString() });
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
        // Restored records already sit in a backup file; count them as backed up,
        // unless other records were still waiting for a backup
        const before = await db.applications.toArray();
        const allBackedUp = unbackedCount(before, settings.lastBackupMaxId) === 0;
        const lastId = await db.applications.bulkAdd(valid);
        if (allBackedUp && typeof lastId === "number") {
          onUpdateSettings({ lastBackupMaxId: lastId });
        }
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
    // Sticky, not fixed: it stays in the page's flow, so however many rows it
    // wraps to on a narrow screen, it never covers the content below it
    <div
      className="sticky top-0 z-30"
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

        {/* Right: actions; below 1280px wide the secondary ones show only their icon */}
        <div className="flex items-center gap-2 ml-auto flex-wrap justify-end">
          <ToolbarButton onClick={onAddNew} icon="+" label="New Application" primary />
          <ToolbarButton onClick={onPasteEmail} icon="✉" label="Paste Rejection Email" />
          {onCheckGmail && <ToolbarButton onClick={onCheckGmail} icon="📬" label="Check Gmail" />}

          <ToolbarButton
            onClick={onToggleDashboard}
            icon={dashboardOpen ? "🪦" : "📊"}
            label={dashboardOpen ? "Graveyard" : "Dashboard"}
          />

          <ToolbarButton onClick={loadSampleData} icon="🌱" label="Load Demo" />

          <ToolbarButton onClick={exportData} icon="⬇" label="Export" />
          <ToolbarButton onClick={importData} icon="⬆" label="Import" />

          <ToolbarButton
            onClick={() => setSettingsOpen((v) => !v)}
            icon="⚙"
            label="Settings"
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
            icon={settings.soundEnabled ? "🔊" : "🔇"}
            label={settings.soundEnabled ? "Sound on" : "Sound off"}
            pressed={settings.soundEnabled}
          />

          <GhostThreshold
            days={settings.ghostThresholdDays}
            onChange={(days) => onUpdateSettings({ ghostThresholdDays: days })}
          />
        </div>
      </div>

      {settingsOpen && (
        <SettingsPanel id={panelId} settings={settings} onUpdateSettings={onUpdateSettings} />
      )}
    </div>
  );
}

/**
 * Days of silence before an application becomes a ghost. What is typed stays a
 * draft until it is a whole number from 1 to 365, so clearing the box to type a
 * new number never saves 0 (which would turn every application into a ghost).
 */
function GhostThreshold({ days, onChange }: { days: number; onChange: (days: number) => void }) {
  const [draft, setDraft] = useState(String(days));
  // Follow the saved value when it changes elsewhere (e.g. settings loading)
  const [saved, setSaved] = useState(days);
  if (days !== saved) {
    setSaved(days);
    setDraft(String(days));
  }
  const valid = parseGhostThreshold(draft) !== null;

  return (
    <label className="flex items-center gap-1.5 text-xs cursor-pointer text-grave-muted">
      <span className="hidden md:inline">👻 Ghost after</span>
      <input
        type="number"
        min={1}
        max={365}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          const next = parseGhostThreshold(e.target.value);
          if (next !== null && next !== days) onChange(next);
        }}
        onBlur={() => setDraft(String(days))}
        aria-invalid={!valid}
        className={`w-12 px-1.5 py-1 text-xs rounded text-center bg-white/5 border focus:outline-none focus:ring-1 focus:ring-grave-glow text-grave-label ${
          valid ? "border-white/10" : "border-grave-blood"
        }`}
        aria-label="Days of silence before an application becomes a ghost, from 1 to 365"
      />
      <span className="hidden md:inline">days</span>
    </label>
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

/**
 * A toolbar button: icon plus label. Secondary buttons show only the icon below
 * 1280px wide (the primary one below 640px); the label is always the button's
 * accessible name and its tooltip.
 */
function ToolbarButton({
  onClick,
  icon,
  label,
  primary,
  expanded,
  controls,
  pressed,
}: {
  onClick: () => void;
  icon: string;
  label: string;
  primary?: boolean;
  expanded?: boolean;
  controls?: string;
  pressed?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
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
      <span aria-hidden="true">{icon}</span>
      <span className={primary ? "hidden sm:inline ml-1" : "hidden xl:inline ml-1"}>{label}</span>
    </button>
  );
}
