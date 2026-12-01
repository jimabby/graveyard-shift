import Dexie, { type EntityTable } from "dexie";
import type { Application, AppSettings } from "./types";

class GraveyardDB extends Dexie {
  applications!: EntityTable<Application, "id">;
  settings!: EntityTable<AppSettings, "id">;

  constructor() {
    super("GraveyardShift");
    this.version(1).stores({
      applications: "++id, company, role, status, dateApplied, lastUpdated",
      settings: "++id",
    });
    // v2: settings gain optional aiProvider / userApiKey (bring-your-own-key).
    // No new indexes, so existing rows need no upgrade step.
    this.version(2).stores({
      applications: "++id, company, role, status, dateApplied, lastUpdated",
      settings: "++id",
    });
  }
}

export const db = new GraveyardDB();

// ─── Settings helpers ─────────────────────────────────────────────────────────

import { DEFAULT_SETTINGS } from "./types";

export async function getSettings(): Promise<AppSettings> {
  const settings = await db.settings.toArray();
  if (settings.length === 0) {
    const id = await db.settings.add({ ...DEFAULT_SETTINGS });
    return { ...DEFAULT_SETTINGS, id };
  }
  return settings[0];
}

export async function updateSettings(partial: Partial<AppSettings>): Promise<void> {
  const settings = await getSettings();
  await db.settings.update(settings.id!, partial);
}
