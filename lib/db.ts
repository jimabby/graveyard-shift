import Dexie, { type EntityTable } from "dexie";
import type { Application, AppSettings } from "./types";
import { SAMPLE_APPLICATIONS, SAMPLE_RISEN_GRAVE, sampleRisenChild } from "./sampleData";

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

// ─── Demo graveyard helpers ───────────────────────────────────────────────────

/** Replaces the demo graveyard with a fresh one; the user's own records are untouched. Returns how many demo records were added. */
export async function loadDemoGraveyard(): Promise<number> {
  return db.transaction("rw", db.applications, async () => {
    const oldDemo = await db.applications.filter((a) => a.demo === true).primaryKeys();
    await db.applications.bulkDelete(oldDemo);
    const records = [...SAMPLE_APPLICATIONS, SAMPLE_RISEN_GRAVE].map((a) => ({ ...a, demo: true }));
    const ids = await db.applications.bulkAdd(records as Application[], { allKeys: true });
    const graveId = ids[ids.length - 1] as number;
    await db.applications.add({ ...sampleRisenChild(graveId), demo: true } as Application);
    return records.length + 1;
  });
}

/** Removes every demo record; returns how many */
export async function clearDemoGraveyard(): Promise<number> {
  const keys = await db.applications.filter((a) => a.demo === true).primaryKeys();
  await db.applications.bulkDelete(keys);
  return keys.length;
}

/** How many demo records the next load will add (for the confirmation text) */
export const DEMO_SIZE = SAMPLE_APPLICATIONS.length + 2;
