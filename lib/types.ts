// ─── Core domain types ───────────────────────────────────────────────────────

export type ApplicationStatus = "Active" | "Rejected" | "Ghosted" | "Offer";

export type ApplicationStage =
  | "Applied"
  | "Recruiter screen"
  | "Technical interview"
  | "Final round";

export type TombstoneStyle = "simple" | "cross" | "obelisk" | "ornate";

/** Maps stage of death → tombstone style */
export const STAGE_TO_TOMBSTONE: Record<ApplicationStage, TombstoneStyle> = {
  Applied: "simple",
  "Recruiter screen": "cross",
  "Technical interview": "obelisk",
  "Final round": "ornate",
};

// ─── Autopsy report ──────────────────────────────────────────────────────────

export interface AutopsyReport {
  causeOfDeath: string;      // one sentence
  fatalWound: string;
  contributingFactors: string[]; // 1-3 items
  lessons: string[];             // 1-3 items
  preventionPlan: string[];      // exactly 3 concrete actions
  epitaph: string;               // max 60 characters
}

// ─── Application record ───────────────────────────────────────────────────────

export interface Application {
  id?: number;              // Dexie auto-increment
  company: string;
  role: string;
  dateApplied: string;      // ISO date string
  stage: ApplicationStage;
  status: ApplicationStatus;
  notes: string;
  rejectionEmail: string;   // optional, pasted text
  dateOfDeath?: string;     // ISO date string when status became Rejected/Ghosted
  stageOfDeath?: ApplicationStage;
  autopsy?: AutopsyReport;
  autopsyLoading?: boolean;
  cooldownMonths: number;   // default 6
  resurrectionDate?: string; // ISO date string
  parentGraveId?: number;   // id of the grave this was resurrected from
  preventionPlanChecklist?: boolean[]; // tracks checklist state for resurrected apps
  lastUpdated: string;      // ISO datetime for ghost detection
  ghostFollowUpDraft?: string; // AI-generated follow-up email
}

// ─── App settings ─────────────────────────────────────────────────────────────

export interface AppSettings {
  id?: number;
  ghostThresholdDays: number; // default 30
  defaultCooldownMonths: number; // default 6
  soundEnabled: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  ghostThresholdDays: 30,
  defaultCooldownMonths: 6,
  soundEnabled: false,
};

// ─── Status transition helpers ───────────────────────────────────────────────

/** Returns true if the given transition is allowed */
export function isValidTransition(
  from: ApplicationStatus,
  to: ApplicationStatus
): boolean {
  if (from === to) return true;
  const allowed: Record<ApplicationStatus, ApplicationStatus[]> = {
    Active: ["Rejected", "Ghosted", "Offer"],
    Rejected: [], // only via Resurrect (creates new record)
    Ghosted: ["Active", "Rejected"],
    Offer: [],
  };
  return allowed[from].includes(to);
}

/** Returns true if status requires a grave (tombstone) */
export function isGrave(status: ApplicationStatus): boolean {
  return status === "Rejected" || status === "Ghosted";
}

/** Returns true if the application is a wandering ghost */
export function isGhost(app: Application, ghostThresholdDays: number): boolean {
  if (app.status !== "Active") return false;
  const lastUpdated = new Date(app.lastUpdated);
  const now = new Date();
  const daysSince = (now.getTime() - lastUpdated.getTime()) / (1000 * 60 * 60 * 24);
  return daysSince >= ghostThresholdDays;
}

/** Compute resurrection date */
export function computeResurrectionDate(
  dateOfDeath: string,
  cooldownMonths: number
): string {
  const d = new Date(dateOfDeath);
  d.setMonth(d.getMonth() + cooldownMonths);
  return d.toISOString().split("T")[0];
}

/** Returns true if the grave is ready to resurrect */
export function isReadyToResurrect(app: Application): boolean {
  if (!app.resurrectionDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const resurrection = new Date(app.resurrectionDate);
  resurrection.setHours(0, 0, 0, 0);
  return resurrection <= today;
}

/** Clamp epitaph to 60 characters */
export function clampEpitaph(epitaph: string): string {
  return epitaph.length > 60 ? epitaph.slice(0, 57) + "..." : epitaph;
}
