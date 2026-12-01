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

/** Returns the user's local calendar date as a YYYY-MM-DD string */
export function getLocalDateString(date?: Date): string {
  return (date ?? new Date()).toLocaleDateString('en-CA');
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
  const [y, m, d] = dateOfDeath.split('-').map(Number);
  const date = new Date(y, m - 1, d); // local date, no UTC shift
  date.setMonth(date.getMonth() + cooldownMonths);
  return getLocalDateString(date);
}

/** Returns true if the grave is ready to resurrect */
export function isReadyToResurrect(app: Application): boolean {
  if (!app.resurrectionDate) return false;
  return app.resurrectionDate <= getLocalDateString();
}

/** Clamp epitaph to 60 characters */
export function clampEpitaph(epitaph: string): string {
  return epitaph.length > 60 ? epitaph.slice(0, 57) + "..." : epitaph;
}

// ─── Dashboard stats ──────────────────────────────────────────────────────────

export interface DashboardStats {
  totalGraves: number;
  rejected: number;
  ghosted: number;
  readyToResurrect: number;
  byStage: Record<string, number>;
  topFatalWounds: Array<{ wound: string; count: number }>;
  upcomingResurrections: Application[];
}

export function computeDashboardStats(applications: Application[]): DashboardStats {
  const graves = applications.filter(
    (a) => a.status === "Rejected" || a.status === "Ghosted"
  );

  const rejected = graves.filter((a) => a.status === "Rejected").length;
  const ghosted = graves.filter((a) => a.status === "Ghosted").length;
  const readyToResurrect = graves.filter(isReadyToResurrect).length;

  // Deaths by stage
  const byStage: Record<string, number> = {};
  for (const a of graves) {
    const s = a.stageOfDeath ?? "Unknown";
    byStage[s] = (byStage[s] ?? 0) + 1;
  }

  // Top fatal wounds (top 3)
  const woundCounts: Record<string, number> = {};
  for (const a of graves) {
    if (a.autopsy?.fatalWound) {
      const wound = a.autopsy.fatalWound;
      woundCounts[wound] = (woundCounts[wound] ?? 0) + 1;
    }
  }
  const topFatalWounds = Object.entries(woundCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([wound, count]) => ({ wound, count }));

  // Upcoming resurrections: graves with resurrectionDate in the next 7 days (not yet ready)
  const today = getLocalDateString();
  const sevenDaysFromNow = getLocalDateString(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  );
  const upcomingResurrections = graves
    .filter(
      (a) =>
        a.resurrectionDate != null &&
        a.resurrectionDate > today &&
        a.resurrectionDate <= sevenDaysFromNow
    )
    .sort((a, b) =>
      (a.resurrectionDate ?? "").localeCompare(b.resurrectionDate ?? "")
    );

  return {
    totalGraves: graves.length,
    rejected,
    ghosted,
    readyToResurrect,
    byStage,
    topFatalWounds,
    upcomingResurrections,
  };
}

// ─── Export / import ──────────────────────────────────────────────────────────

export interface ExportPayload {
  applications: Application[];
}

export function exportData(applications: Application[]): ExportPayload {
  return { applications };
}

export function importData(payload: ExportPayload): Application[] {
  return payload.applications;
}

// ─── Status-Action pure functions ────────────────────────────────────────────

/**
 * Fields submitted by the new-application form.
 * `rejectionDate` is required when `status === 'Rejected'`.
 */
export interface NewApplicationFields {
  company: string;
  role: string;
  dateApplied: string;           // YYYY-MM-DD
  stage: ApplicationStage;
  status: "Active" | "Rejected"; // only these two are valid at creation
  notes: string;
  rejectionEmail: string;
  cooldownMonths: number;
  rejectionDate?: string;        // YYYY-MM-DD, required when status === 'Rejected'
}

/**
 * Builds a complete new Application record ready for `db.applications.add`.
 * Requirement 4.1
 */
export function buildNewApplication(
  fields: NewApplicationFields,
  settings: Pick<AppSettings, "defaultCooldownMonths">
): Omit<Application, "id"> {
  const cooldown = fields.cooldownMonths ?? settings.defaultCooldownMonths;
  const base: Omit<Application, "id"> = {
    company: fields.company,
    role: fields.role,
    dateApplied: fields.dateApplied,
    stage: fields.stage,
    status: fields.status,
    notes: fields.notes,
    rejectionEmail: fields.rejectionEmail,
    cooldownMonths: cooldown,
    lastUpdated: new Date().toISOString(),
  };

  if (fields.status === "Rejected" && fields.rejectionDate) {
    return {
      ...base,
      dateOfDeath: fields.rejectionDate,
      stageOfDeath: fields.stage,
      resurrectionDate: computeResurrectionDate(fields.rejectionDate, cooldown),
    };
  }

  // Active path — omit all death fields
  return base;
}

/**
 * Builds a patch to mark an Active application as Rejected.
 * Only produces a patch when `isValidTransition(app.status, 'Rejected')` is true.
 * Requirement 4.2
 */
export function buildMarkRejectedPatch(
  app: Application,
  rejectionDate: string
): Partial<Application> {
  if (!isValidTransition(app.status, "Rejected")) {
    return {};
  }
  return {
    status: "Rejected",
    dateOfDeath: rejectionDate,
    stageOfDeath: app.stage,
    resurrectionDate: computeResurrectionDate(rejectionDate, app.cooldownMonths),
  };
}

/**
 * Builds a patch to bury a Ghost (or Active) application as Ghosted.
 * Only produces a patch when `isValidTransition(app.status, 'Ghosted')` is true.
 * Requirement 4.3
 */
export function buildBuryGhostPatch(app: Application): Partial<Application> {
  if (!isValidTransition(app.status, "Ghosted")) {
    return {};
  }
  const today = getLocalDateString();
  return {
    status: "Ghosted",
    dateOfDeath: today,
    stageOfDeath: app.stage,
    resurrectionDate: computeResurrectionDate(today, app.cooldownMonths),
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * Builds a patch to mark an application back to Active (e.g. un-ghosting).
 * Requirement 4.4
 */
export function buildMarkAlivePatch(_app: Application): Partial<Application> {
  return {
    status: "Active",
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * Builds a new Active application resurrected from a grave.
 * Requirement 4.5
 */
export function buildResurrectedApplication(
  grave: Application,
  checklist: boolean[]
): Omit<Application, "id"> {
  return {
    company: grave.company,
    role: grave.role,
    dateApplied: getLocalDateString(),
    stage: grave.stage ?? "Applied",
    status: "Active",
    notes: "",
    rejectionEmail: "",
    cooldownMonths: grave.cooldownMonths,
    lastUpdated: new Date().toISOString(),
    parentGraveId: grave.id,
    preventionPlanChecklist: checklist,
  };
}
