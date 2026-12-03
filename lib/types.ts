import { validateAutopsyReport } from "./autopsy";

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
  preventionPlan?: string[]; // the coroner's prevention plan, copied from the grave at resurrection
  preventionPlanChecklist?: boolean[]; // tracks checklist state for resurrected apps
  lastUpdated: string;      // ISO datetime for ghost detection
  ghostFollowUpDraft?: string; // AI-generated follow-up email
  demo?: boolean; // part of the demo graveyard: replaced by a new demo, removed by "Clear the demo", never counted for backups
}

// ─── App settings ─────────────────────────────────────────────────────────────

/** AI providers a user can bring their own key for (bring-your-own-key spec) */
export type AiProvider = "anthropic" | "openai" | "gemini" | "deepseek";

export interface AppSettings {
  id?: number;
  ghostThresholdDays: number; // default 30
  defaultCooldownMonths: number; // default 6
  soundEnabled: boolean;
  aiProvider?: AiProvider; // unset = the server's Anthropic key
  userApiKey?: string; // stored only in this browser's IndexedDB; never logged
  lastBackupAt?: string; // ISO datetime of the last ⬇ Export
  lastBackupMaxId?: number; // highest application id covered by a backup (or by demo data)
  verdict?: SavedVerdict; // the coroner's last verdict on the pattern across autopsies
  tourSeen?: boolean; // the coroner's tour has been shown (or ended) once
}

/** The coroner's reading of what keeps killing the applications (POST /api/verdict) */
export interface CoronerVerdict {
  pattern: string; // a short headline naming the recurring cause
  verdict: string; // two or three sentences
  advice: string[]; // exactly 3 concrete actions
}

/** A verdict as saved in settings, with what it was based on */
export interface SavedVerdict extends CoronerVerdict {
  basedOn: number; // how many autopsies it read
  at: string; // ISO datetime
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

/**
 * Parses a YYYY-MM-DD string as local midnight.
 * `new Date("2026-11-03")` means UTC midnight, which shows as 2 Nov in the Americas.
 */
export function parseLocalDate(dateString: string): Date {
  const [y, m, d] = dateString.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Formats a YYYY-MM-DD string for display without shifting it a day */
export function formatLocalDate(
  dateString: string,
  options: Intl.DateTimeFormatOptions = { month: "long", day: "numeric", year: "numeric" }
): string {
  return parseLocalDate(dateString).toLocaleDateString("en-US", options);
}

/** Whole days between an ISO datetime and `now` */
export function daysSince(isoDateTime: string, now: number = Date.now()): number {
  return Math.floor((now - new Date(isoDateTime).getTime()) / 86400000);
}

/** Returns true if status requires a grave (tombstone) */
export function isGrave(status: ApplicationStatus): boolean {
  return status === "Rejected" || status === "Ghosted";
}

/** Returns true if the application is a wandering ghost */
export function isGhost(
  app: Application,
  ghostThresholdDays: number,
  now: number = Date.now()
): boolean {
  if (app.status !== "Active") return false;
  const lastUpdated = new Date(app.lastUpdated);
  const daysSince = (now - lastUpdated.getTime()) / (1000 * 60 * 60 * 24);
  return daysSince >= ghostThresholdDays;
}

/** Compute resurrection date */
export function computeResurrectionDate(
  dateOfDeath: string,
  cooldownMonths: number
): string {
  const date = parseLocalDate(dateOfDeath); // local date, no UTC shift
  date.setMonth(date.getMonth() + cooldownMonths);
  return getLocalDateString(date);
}

/** Returns true if the grave is ready to resurrect (on `today`, by default the real one) */
export function isReadyToResurrect(app: Application, today: string = getLocalDateString()): boolean {
  if (!app.resurrectionDate) return false;
  return app.resurrectionDate <= today;
}

/** Longest free text (notes, rejection email) sent to Claude */
export const MAX_LONG_TEXT = 5000;
/** Longest short field (company, role, stage) sent to Claude */
export const MAX_SHORT_TEXT = 200;

/** Returns `value` as a string of at most `max` characters; non-strings become "" */
export function capText(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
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
  risen: number; // graves that have already risen as a new application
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
  // A grave that has already risen is not waiting to rise again
  const risenIds = risenGraveIds(applications);
  const risen = graves.filter((a) => a.id != null && risenIds.has(a.id)).length;
  const readyToResurrect = graves.filter((a) => canResurrect(a, risenIds)).length;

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
        a.resurrectionDate <= sevenDaysFromNow &&
        !(a.id != null && risenIds.has(a.id))
    )
    .sort((a, b) =>
      (a.resurrectionDate ?? "").localeCompare(b.resurrectionDate ?? "")
    );

  return {
    totalGraves: graves.length,
    rejected,
    ghosted,
    readyToResurrect,
    risen,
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

const STATUSES: ApplicationStatus[] = ["Active", "Rejected", "Ghosted", "Offer"];
const STAGES = Object.keys(STAGE_TO_TOMBSTONE) as ApplicationStage[];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// The read-back check rejects dates like 2026-13-45, which Date would roll over
const isDateString = (v: unknown): v is string =>
  typeof v === "string" && DATE_RE.test(v) && getLocalDateString(parseLocalDate(v)) === v;
const isStage = (v: unknown): v is ApplicationStage =>
  STAGES.includes(v as ApplicationStage);

/**
 * Checks one imported record and returns a clean copy without its `id`
 * (Dexie assigns new ones), or null if a required field is missing or malformed.
 * Optional fields that are malformed are dropped rather than failing the record.
 */
function sanitiseImportedApplication(raw: unknown): Application | null {
  if (raw === null || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;

  if (typeof r.company !== "string" || r.company.length === 0) return null;
  if (typeof r.role !== "string" || r.role.length === 0) return null;
  if (!isDateString(r.dateApplied)) return null;
  if (!isStage(r.stage)) return null;
  if (!STATUSES.includes(r.status as ApplicationStatus)) return null;
  if (typeof r.lastUpdated !== "string" || Number.isNaN(Date.parse(r.lastUpdated))) return null;

  const cooldown =
    typeof r.cooldownMonths === "number" && r.cooldownMonths >= 0 && r.cooldownMonths <= 24
      ? r.cooldownMonths
      : DEFAULT_SETTINGS.defaultCooldownMonths;

  const app: Application = {
    company: r.company,
    role: r.role,
    dateApplied: r.dateApplied,
    stage: r.stage,
    status: r.status as ApplicationStatus,
    notes: typeof r.notes === "string" ? r.notes : "",
    rejectionEmail: typeof r.rejectionEmail === "string" ? r.rejectionEmail : "",
    cooldownMonths: cooldown,
    lastUpdated: r.lastUpdated,
  };

  if (isDateString(r.dateOfDeath)) app.dateOfDeath = r.dateOfDeath;
  if (isStage(r.stageOfDeath)) app.stageOfDeath = r.stageOfDeath;
  if (isDateString(r.resurrectionDate)) app.resurrectionDate = r.resurrectionDate;
  if (validateAutopsyReport(r.autopsy)) app.autopsy = r.autopsy;
  if (typeof r.parentGraveId === "number") app.parentGraveId = r.parentGraveId;
  if (Array.isArray(r.preventionPlan) && r.preventionPlan.every((s) => typeof s === "string")) {
    app.preventionPlan = r.preventionPlan;
  }
  if (Array.isArray(r.preventionPlanChecklist) && r.preventionPlanChecklist.every((b) => typeof b === "boolean")) {
    app.preventionPlanChecklist = r.preventionPlanChecklist;
  }
  if (typeof r.ghostFollowUpDraft === "string") app.ghostFollowUpDraft = r.ghostFollowUpDraft;
  if (r.demo === true) app.demo = true;

  return app;
}

/**
 * Reads an export file's parsed JSON. Throws if it isn't `{ applications: [...] }`;
 * otherwise returns the valid records (ids removed) and skips the invalid ones.
 */
export interface ImportWithLinks {
  applications: Application[];
  /** sourceIds[i] is the id applications[i] had in the file, if it had one. */
  sourceIds: (number | undefined)[];
}

/** Like `importData`, but also returns the id each kept record had in the file. */
export function importDataWithLinks(payload: unknown): ImportWithLinks {
  if (
    payload === null ||
    typeof payload !== "object" ||
    !Array.isArray((payload as Record<string, unknown>).applications)
  ) {
    throw new Error("expected a Graveyard Shift export: { applications: [...] }");
  }
  const applications: Application[] = [];
  const sourceIds: (number | undefined)[] = [];
  for (const raw of (payload as ExportPayload).applications as unknown[]) {
    const app = sanitiseImportedApplication(raw);
    if (app) {
      applications.push(app);
      const id = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>).id : undefined;
      sourceIds.push(typeof id === "number" ? id : undefined);
    }
  }
  return { applications, sourceIds };
}

export function importData(payload: unknown): Application[] {
  return importDataWithLinks(payload).applications;
}

/**
 * New parentGraveId for each imported application that had one. Links to a
 * record in the same file follow it to its new id; links to anything else are
 * dropped (the application keeps its copied preventionPlan).
 * If source ids repeat, the first record with that id wins.
 */
export function relinkParents(
  applications: Application[],
  sourceIds: (number | undefined)[],
  newIds: number[]
): { id: number; parentGraveId: number | undefined }[] {
  const newIdOf = new Map<number, number>();
  sourceIds.forEach((s, i) => {
    if (s !== undefined && !newIdOf.has(s)) newIdOf.set(s, newIds[i]);
  });
  return applications.flatMap((a, i) =>
    a.parentGraveId === undefined ? [] : [{ id: newIds[i], parentGraveId: newIdOf.get(a.parentGraveId) }]
  );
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

/** The stages an application passes through, in order. Requirement 4.1 */
export const STAGE_ORDER: ApplicationStage[] = ["Applied", "Recruiter screen", "Technical interview", "Final round"];

/** The stage after `stage`, or null for "Final round". Requirement 4.1 */
export function nextStage(stage: ApplicationStage): ApplicationStage | null {
  const i = STAGE_ORDER.indexOf(stage);
  return i >= 0 && i < STAGE_ORDER.length - 1 ? STAGE_ORDER[i + 1] : null;
}

/**
 * Builds a patch that moves an Active application one stage forward.
 * Resetting lastUpdated is deliberate: news from the company means it is no longer silent.
 * Requirement 4.2
 */
export function buildAdvanceStagePatch(app: Application): Partial<Application> {
  const next = nextStage(app.stage);
  if (app.status !== "Active" || next === null) return {};
  return { stage: next, lastUpdated: new Date().toISOString() };
}

/**
 * Builds a patch that turns an Active application into an offer.
 * Requirement 4.3
 */
export function buildOfferPatch(app: Application): Partial<Application> {
  if (app.status !== "Active" || !isValidTransition(app.status, "Offer")) return {};
  return { status: "Offer", lastUpdated: new Date().toISOString() };
}

/**
 * Builds a new Active application resurrected from a grave.
 * Requirement 4.5
 */
export function buildResurrectedApplication(
  grave: Application,
  checklist: boolean[]
): Omit<Application, "id"> {
  const risen: Omit<Application, "id"> = {
    company: grave.company,
    role: grave.role,
    dateApplied: getLocalDateString(),
    // A new application starts from the beginning, wherever the old one died
    stage: "Applied",
    status: "Active",
    notes: "",
    rejectionEmail: "",
    cooldownMonths: grave.cooldownMonths,
    lastUpdated: new Date().toISOString(),
    parentGraveId: grave.id,
    preventionPlanChecklist: checklist,
  };
  // The plan travels with the new application, so it survives the grave's deletion
  if (grave.autopsy?.preventionPlan) risen.preventionPlan = [...grave.autopsy.preventionPlan];
  if (grave.demo) risen.demo = true;
  return risen;
}

/** Ids of graves that have risen: a later application names each as its parent */
export function risenGraveIds(applications: Application[]): Set<number> {
  const ids = new Set<number>();
  for (const a of applications) {
    if (typeof a.parentGraveId === "number") ids.add(a.parentGraveId);
  }
  return ids;
}

/** Ready to resurrect and not risen yet: each grave rises once */
export function canResurrect(grave: Application, risenIds: Set<number>): boolean {
  return isReadyToResurrect(grave) && !(grave.id != null && risenIds.has(grave.id));
}

/** "2 of 3": how much of a risen application's prevention plan is done */
export function planProgress(app: Application): { done: number; total: number } | null {
  const total = app.preventionPlan?.length ?? app.preventionPlanChecklist?.length ?? 0;
  if (total === 0) return null;
  const done = (app.preventionPlanChecklist ?? []).slice(0, total).filter(Boolean).length;
  return { done, total };
}

// ─── Form checks ──────────────────────────────────────────────────────────────

/**
 * What's wrong with a date of death, or null: it can't come before the
 * application or after today. All dates are YYYY-MM-DD, so strings compare.
 */
export function deathDateProblem(
  dateApplied: string,
  dateOfDeath: string,
  today: string
): string | null {
  if (dateOfDeath > today) return "A death can't be dated in the future.";
  if (dateApplied && dateOfDeath < dateApplied) {
    return "It can't have died before you applied. Check both dates.";
  }
  return null;
}

/** The ghost threshold typed into the toolbar: a whole number of days from 1 to 365, or null */
export function parseGhostThreshold(text: string): number | null {
  if (!/^\d{1,3}$/.test(text.trim())) return null;
  const days = Number(text.trim());
  return days >= 1 && days <= 365 ? days : null;
}

// ─── Rejection email intake (rejection-email-intake spec) ─────────────────────

/** What Claude extracted from a pasted rejection email; empty string = not stated */
export interface ParsedRejection {
  company: string;
  role: string;
  stageReached: string;
  rejectionDate: string;
  confidence: "high" | "medium" | "low";
}

/**
 * The first Active application to the same company (trimmed, case-insensitive),
 * so a pasted rejection can close it instead of creating a duplicate.
 */
export function findMatchingActiveApplication(
  company: string,
  applications: Application[]
): Application | undefined {
  const target = company.trim().toLowerCase();
  if (!target) return undefined;
  return applications.find(
    (a) => a.status === "Active" && a.company.trim().toLowerCase() === target
  );
}

/**
 * Turns a parsed email into ApplicationForm starting values. Only fields the
 * email actually stated are filled; the date falls back to `today` and the
 * stage is used only when it is one of the four known stages.
 */
export function buildIntakeInitialValues(
  parsed: ParsedRejection,
  pastedEmail: string,
  today: string
): Partial<NewApplicationFields> {
  const values: Partial<NewApplicationFields> = {
    status: "Rejected",
    rejectionDate: isDateString(parsed.rejectionDate) ? parsed.rejectionDate : today,
    rejectionEmail: pastedEmail,
  };
  if (parsed.company.trim()) values.company = parsed.company.trim();
  if (parsed.role.trim()) values.role = parsed.role.trim();
  if (isStage(parsed.stageReached)) values.stage = parsed.stageReached;
  return values;
}

/**
 * A model's reply without its <think>…</think> blocks: some hosts put a
 * reasoning model's thinking in the reply itself.
 */
export function stripThinking(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

/**
 * Reads JSON a model wrote as text. Tolerates ```json fences, a <think>…</think>
 * block (some hosts put a reasoning model's thinking in the reply), and words
 * around a single JSON object. Returns null when there is no JSON to read.
 */
export function parseModelJson(text: string): unknown {
  const tryParse = (s: string): { ok: boolean; value?: unknown } => {
    try {
      return { ok: true, value: JSON.parse(s) };
    } catch {
      return { ok: false };
    }
  };

  const cleaned = stripThinking(text);
  const fenced = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const direct = tryParse(fenced ? fenced[1] : cleaned);
  if (direct.ok) return direct.value;

  // Last resort: the outermost {...} in the reply
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    const inner = tryParse(cleaned.slice(start, end + 1));
    if (inner.ok) return inner.value;
  }
  return null;
}

// ─── Omens: what the scene's atmosphere says about the data ──────────────────
// Every haunting effect in the graveyard maps to a fact (spooky-ui.md,
// "What each element means"). These pure functions decide them.

export type MoonPhase = "pale" | "ominous" | "blood";

export interface Omens {
  /** Graves whose date of death falls in the last 30 days */
  recentDeaths: number;
  /** Active applications silent for at least the ghost threshold */
  ghosts: number;
  /** pale: no deaths in 30 days; ominous: 1–2; blood: 3 or more */
  moon: MoonPhase;
  /** 0.3–1: fog thickens with each ghost, full at 3 */
  fog: number;
  /** 0.2–0.7: darkness at the screen's edges = share of applications that died */
  gloom: number;
  /** Graves with no autopsy yet: eyes watch from the dark until the coroner examines them */
  unexamined: number;
  /** Active applications still waiting for news (not yet ghosts): ravens circle overhead */
  waiting: number;
}

export function computeOmens(
  applications: Application[],
  ghostThresholdDays: number,
  today: string,
  now: number = Date.now()
): Omens {
  const cutoffDate = parseLocalDate(today);
  cutoffDate.setDate(cutoffDate.getDate() - 30);
  const cutoff = getLocalDateString(cutoffDate);

  const graves = applications.filter((a) => isGrave(a.status));
  const recentDeaths = graves.filter(
    (a) => a.dateOfDeath !== undefined && a.dateOfDeath > cutoff && a.dateOfDeath <= today
  ).length;
  const ghosts = applications.filter((a) => isGhost(a, ghostThresholdDays, now)).length;
  const active = applications.filter((a) => a.status === "Active").length;

  return {
    recentDeaths,
    ghosts,
    moon: recentDeaths >= 3 ? "blood" : recentDeaths >= 1 ? "ominous" : "pale",
    fog: 0.3 + (0.7 * Math.min(ghosts, 3)) / 3,
    gloom: applications.length === 0 ? 0.2 : 0.2 + (0.5 * graves.length) / applications.length,
    unexamined: graves.filter((a) => !a.autopsy).length,
    waiting: active - ghosts,
  };
}

export type Weathering = "fresh" | "settled" | "ancient";

/** How a grave has weathered: fresh earth under 14 days, cracks after that, moss after 180 */
export function graveWeathering(dateOfDeath: string | undefined, today: string): Weathering {
  if (!dateOfDeath) return "settled";
  const days = Math.round(
    (parseLocalDate(today).getTime() - parseLocalDate(dateOfDeath).getTime()) / 86400000
  );
  if (days < 14) return "fresh";
  if (days < 180) return "settled";
  return "ancient";
}

/** A grave's lean in degrees: none when fresh, slight when settled, up to 2.4° when ancient */
export function graveTilt(id: number | undefined, weathering: Weathering): number {
  if (weathering === "fresh") return 0;
  const lean = (((id ?? 0) * 37) % 7) - 3; // -3..3, stable per grave
  return weathering === "ancient" ? lean * 0.8 : lean * 0.4;
}

/**
 * How present a ghost is: it fades from 0.95 at the threshold to 0.45 at three
 * times the threshold, and its eyes turn red at twice the threshold.
 */
export function ghostPresence(
  daysSilent: number,
  ghostThresholdDays: number
): { opacity: number; redEyes: boolean } {
  const threshold = Math.max(1, ghostThresholdDays);
  const overdue = Math.max(0, daysSilent / threshold - 1);
  return {
    opacity: Math.max(0.45, 0.95 - 0.25 * overdue),
    redEyes: daysSilent >= 2 * threshold,
  };
}

// ─── Backups: the data lives only in this browser ────────────────────────────

/** Remind the user to export once this many applications aren't in a backup */
export const BACKUP_NUDGE_AT = 3;

/**
 * Applications added since the last backup. Ids are assigned in increasing
 * order, so everything above the highest backed-up id is new. (Edits to older
 * records aren't counted; the reminder says "added".)
 */
export function unbackedCount(applications: Application[], lastBackupMaxId: number | undefined): number {
  const covered = lastBackupMaxId ?? 0;
  return applications.filter((a) => !a.demo && (a.id ?? 0) > covered).length;
}

// ─── The coroner's verdict across autopsies (POST /api/verdict) ──────────────

/** One examined grave, as the verdict route reads it */
export interface VerdictCase {
  company: string;
  role: string;
  stage: string;
  causeOfDeath: string;
  fatalWound: string;
  contributingFactors: string[];
}

/** The verdict reads at most this many autopsies, the most recent deaths first */
export const MAX_VERDICT_CASES = 20;
/** ...and needs at least this many to see a pattern */
export const MIN_VERDICT_CASES = 2;
/** Longest finding (cause, wound or factor) the verdict route accepts */
export const MAX_FINDING_TEXT = 500;

/** The examined graves to send for a verdict, most recent death first */
export function buildVerdictCases(applications: Application[]): VerdictCase[] {
  return applications
    .filter((a): a is Application & { autopsy: AutopsyReport } => isGrave(a.status) && !!a.autopsy)
    .sort((a, b) => (b.dateOfDeath ?? "").localeCompare(a.dateOfDeath ?? ""))
    .slice(0, MAX_VERDICT_CASES)
    .map((a) => ({
      company: a.company,
      role: a.role,
      stage: a.stageOfDeath ?? a.stage,
      causeOfDeath: a.autopsy.causeOfDeath,
      fatalWound: a.autopsy.fatalWound,
      contributingFactors: a.autopsy.contributingFactors,
    }));
}

/**
 * The server's copy of the cases a request sent: at most MAX_VERDICT_CASES,
 * every text capped, anything malformed dropped. Never throws.
 */
export function sanitiseVerdictCases(raw: unknown): VerdictCase[] {
  if (!Array.isArray(raw)) return [];
  const cases: VerdictCase[] = [];
  for (const item of raw.slice(0, MAX_VERDICT_CASES)) {
    if (item === null || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const causeOfDeath = capText(r.causeOfDeath, MAX_FINDING_TEXT);
    const fatalWound = capText(r.fatalWound, MAX_FINDING_TEXT);
    if (!causeOfDeath && !fatalWound) continue;
    cases.push({
      company: capText(r.company, MAX_SHORT_TEXT),
      role: capText(r.role, MAX_SHORT_TEXT),
      stage: capText(r.stage, MAX_SHORT_TEXT),
      causeOfDeath,
      fatalWound,
      contributingFactors: Array.isArray(r.contributingFactors)
        ? r.contributingFactors
            .slice(0, 3)
            .map((f) => capText(f, MAX_FINDING_TEXT))
            .filter((f) => f.length > 0)
        : [],
    });
  }
  return cases;
}

// ─── Walking through time ────────────────────────────────────────────────────

/** The YYYY-MM-DD date `days` days after `date` (before it, when negative) */
export function addDays(date: string, days: number): string {
  const d = parseLocalDate(date);
  d.setDate(d.getDate() + days);
  return getLocalDateString(d);
}

/** Whole calendar days from `from` to `to`, whatever daylight saving did in between */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseLocalDate(to).getTime() - parseLocalDate(from).getTime()) / 86400000);
}

/** The last moment of a calendar day: the clock to judge that day's ghosts by */
export function endOfDay(date: string): number {
  const d = parseLocalDate(date);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

/** Still alive on a past day: no death yet, and silent since it was sent */
function aliveOn(app: Application): Application {
  const alive: Application = {
    ...app,
    status: "Active",
    lastUpdated: parseLocalDate(app.dateApplied).toISOString(),
  };
  delete alive.dateOfDeath;
  delete alive.stageOfDeath;
  delete alive.resurrectionDate;
  return alive;
}

/**
 * The applications as they stood at the end of `date`, for walking through
 * time. Nothing applied for after that day appears. A grave that died later
 * was still alive then, and an offer made later was still waiting. An
 * application updated after that day is taken as silent since it was sent,
 * because its earlier updates aren't recorded. Autopsies carry no date, so
 * they are kept.
 */
export function graveyardAt(applications: Application[], date: string): Application[] {
  const end = endOfDay(date);
  const result: Application[] = [];
  for (const app of applications) {
    if (app.dateApplied > date) continue;
    const updatedLater = new Date(app.lastUpdated).getTime() > end;
    if (isGrave(app.status)) {
      result.push(app.dateOfDeath !== undefined && app.dateOfDeath <= date ? app : aliveOn(app));
    } else if (updatedLater) {
      result.push(aliveOn(app));
    } else {
      result.push(app);
    }
  }
  return result;
}
// ─── Graveyard Wrapped: the year in review ───────────────────────────────────

/** One year of the job hunt, for the shareable "Year in the Grave" card */
export interface YearInTheGrave {
  year: number;
  /** Applications sent that year */
  applied: number;
  /** Graves whose death fell that year, and how they died */
  deaths: number;
  rejected: number;
  ghosted: number;
  /** Deaths the coroner has examined */
  examined: number;
  /** Applications resurrected that year */
  risen: number;
  /** Applications that became offers that year */
  offers: number;
  /** The stage that killed most, with how many */
  deadliestStage: { stage: ApplicationStage; count: number } | null;
  /** The commonest fatal wound among the year's autopsies (ties go to the most recent) */
  topWound: { wound: string; count: number } | null;
  /** The application still waiting longest for news, now */
  longestSilence: { company: string; role: string; days: number } | null;
  /** The year's most recent epitaph */
  epitaph: string | null;
}

const inYear = (date: string | undefined, year: number) =>
  date !== undefined && date.startsWith(`${year}-`);

export function computeYearInTheGrave(
  applications: Application[],
  year: number,
  now: number = Date.now()
): YearInTheGrave {
  const deaths = applications
    .filter((a) => isGrave(a.status) && inYear(a.dateOfDeath, year))
    .sort((a, b) => (b.dateOfDeath ?? "").localeCompare(a.dateOfDeath ?? ""));

  const stageCounts = new Map<ApplicationStage, number>();
  for (const a of deaths) {
    const stage = a.stageOfDeath ?? a.stage;
    stageCounts.set(stage, (stageCounts.get(stage) ?? 0) + 1);
  }
  let deadliestStage: YearInTheGrave["deadliestStage"] = null;
  for (const [stage, count] of stageCounts) {
    if (!deadliestStage || count > deadliestStage.count) deadliestStage = { stage, count };
  }

  // Most recent first, so a tie keeps the wound that struck last
  const woundCounts = new Map<string, number>();
  for (const a of deaths) {
    if (a.autopsy) woundCounts.set(a.autopsy.fatalWound, (woundCounts.get(a.autopsy.fatalWound) ?? 0) + 1);
  }
  let topWound: YearInTheGrave["topWound"] = null;
  for (const [wound, count] of woundCounts) {
    if (!topWound || count > topWound.count) topWound = { wound, count };
  }

  let longestSilence: YearInTheGrave["longestSilence"] = null;
  for (const a of applications) {
    if (a.status !== "Active") continue;
    const days = daysSince(a.lastUpdated, now);
    if (days >= 1 && (!longestSilence || days > longestSilence.days)) {
      longestSilence = { company: a.company, role: a.role, days };
    }
  }

  return {
    year,
    applied: applications.filter((a) => inYear(a.dateApplied, year)).length,
    deaths: deaths.length,
    rejected: deaths.filter((a) => a.status === "Rejected").length,
    ghosted: deaths.filter((a) => a.status === "Ghosted").length,
    examined: deaths.filter((a) => a.autopsy).length,
    risen: applications.filter((a) => a.parentGraveId != null && inYear(a.dateApplied, year)).length,
    offers: applications.filter(
      (a) => a.status === "Offer" && inYear(getLocalDateString(new Date(a.lastUpdated)), year)
    ).length,
    deadliestStage,
    topWound,
    longestSilence,
    epitaph: deaths.find((a) => a.autopsy?.epitaph)?.autopsy?.epitaph ?? null,
  };
}

/** Years with something to wrap, newest first: an application sent, a death, or an offer */
export function wrappedYears(applications: Application[]): number[] {
  const years = new Set<number>();
  for (const a of applications) {
    years.add(Number(a.dateApplied.slice(0, 4)));
    if (isGrave(a.status) && a.dateOfDeath) years.add(Number(a.dateOfDeath.slice(0, 4)));
    if (a.status === "Offer") years.add(new Date(a.lastUpdated).getFullYear());
  }
  return [...years].filter((y) => Number.isInteger(y)).sort((a, b) => b - a);
}

export function defaultWrappedYear(applications: Application[], today: string): number {
  const current = Number(today.slice(0, 4));
  const january = today.slice(5, 7) === "01";
  const years = wrappedYears(applications);
  if (january && years.includes(current - 1)) return current - 1;
  if (years.includes(current)) return current;
  return years[0] ?? current;
}

// ─── Premonition ──────────────────────────────────────────────────────────────

/** What the dead at a stage can tell a living application that has reached it */
export interface Premonition {
  stage: ApplicationStage;
  deaths: number;     // graves that died at this stage
  examined: number;   // of those, how many have an autopsy
  warnings: string[]; // up to `max` prevention steps from those autopsies
}

/**
 * The premonition for a living application, or null when it is not Active or
 * no grave died at its stage. Warnings come from the most recent death first,
 * skip duplicates (trimmed, case-insensitive) and steps already in the
 * application's own plan. Calls no AI service.
 */
export function premonitionFor(app: Application, applications: Application[], max = 3): Premonition | null {
  if (app.status !== "Active") return null;
  const fallen = applications
    .filter((g) => isGrave(g.status) && (g.stageOfDeath ?? g.stage) === app.stage)
    .sort((a, b) => (b.dateOfDeath ?? "").localeCompare(a.dateOfDeath ?? ""));
  if (fallen.length === 0) return null;

  const norm = (s: string) => s.trim().toLowerCase();
  const seen = new Set((app.preventionPlan ?? []).map(norm));
  const warnings: string[] = [];
  for (const g of fallen) {
    for (const step of g.autopsy?.preventionPlan ?? []) {
      if (warnings.length >= max) break;
      const key = norm(step);
      if (key && !seen.has(key)) { seen.add(key); warnings.push(step.trim()); }
    }
  }
  return { stage: app.stage, deaths: fallen.length, examined: fallen.filter((g) => g.autopsy).length, warnings };
}
