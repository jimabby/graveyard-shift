// ─── Keeping the graveyard safe in this browser ──────────────────────────────
//
// There is no server database: everything lives in this browser's IndexedDB.
// It survives closing the browser, but clearing site data deletes it, and a
// browser may remove it when the disk is nearly full. So the app asks the
// browser to keep it, and reminds the user to export a backup.

import { getLocalDateString } from "./types";

/**
 * Asks the browser not to remove this site's data when disk space runs low.
 * Chrome and Edge decide silently; Firefox may ask the user. Returns whether
 * the data is now kept; false where the API is missing (tests, old browsers).
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/** Downloads every application as a JSON backup; returns the highest id it contains */
export async function downloadBackup(): Promise<number> {
  const { db } = await import("./db");
  const apps = await db.applications.toArray();
  const blob = new Blob([JSON.stringify({ applications: apps }, null, 2)], {
    type: "application/json",
  });
  saveFile(blob, `graveyard-shift-${getLocalDateString()}.json`);
  return apps.reduce((max, a) => Math.max(max, a.id ?? 0), 0);
}

/** Hands the browser a file to download */
export function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // Give the download a moment to start before releasing the file
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
