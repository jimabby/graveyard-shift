"use client";

import { useState, useEffect, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  db,
  getSettings,
  updateSettings,
  loadDemoGraveyard,
  clearDemoGraveyard,
  DEMO_SIZE,
} from "@/lib/db";
import {
  daysSince,
  isGhost,
  DEFAULT_SETTINGS,
  getLocalDateString,
  buildNewApplication,
  buildMarkRejectedPatch,
  buildBuryGhostPatch,
  buildMarkAlivePatch,
  buildAdvanceStagePatch,
  buildOfferPatch,
  buildResurrectedApplication,
  buildVerdictCases,
  premonitionFor,
} from "@/lib/types";
import type {
  Application,
  AppSettings,
  NewApplicationFields,
  ParsedRejection,
} from "@/lib/types";
import { validateParsedRejection, validateVerdict } from "@/lib/autopsy";
import { playHeartbeat, playResurrection, setSoundEnabled } from "@/lib/sound";
import { requestPersistentStorage } from "@/lib/backup";

import { GraveyardScene } from "@/components/graveyard/GraveyardScene";
import { Toolbar } from "@/components/ui/Toolbar";
import { Modal } from "@/components/modals/Modal";
import { ApplicationForm } from "@/components/forms/ApplicationForm";
import { AutopsyModal } from "@/components/modals/AutopsyModal";
import { GhostModal } from "@/components/modals/GhostModal";
import { ResurrectionModal } from "@/components/modals/ResurrectionModal";
import {
  ConfidenceNote,
  RejectionIntakeModal,
} from "@/components/modals/RejectionIntakeModal";
import { GmailModal, type GmailSession } from "@/components/modals/GmailModal";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { CoronerTour } from "@/components/ui/CoronerTour";
import { TOUR_STEPS } from "@/lib/tour";

type ModalState =
  | { type: "none" }
  | {
      type: "new";
      initialValues?: Partial<NewApplicationFields>;
      confidence?: ParsedRejection["confidence"];
    }
  | { type: "intake"; initialEmail?: string }
  | { type: "gmail" }
  | { type: "edit"; app: Application }
  | { type: "autopsy"; app: Application; error?: string }
  | { type: "ghost"; app: Application }
  | { type: "resurrect"; grave: Application }
  | { type: "dashboard" };

/** Google sign-in client for "Check Gmail"; the button is hidden when it isn't set */
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

/** Whether the open dialog is still the autopsy of this application */
function isAutopsyOf(
  state: ModalState,
  id: number | undefined
): state is Extract<ModalState, { type: "autopsy" }> {
  return id != null && state.type === "autopsy" && state.app.id === id;
}

export default function Home() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [modal, setModal] = useState<ModalState>({ type: "none" });
  const [dashboardOpen, setDashboardOpen] = useState(false);
  // The element that opened the current dialog, to return focus to (costume-polish Requirement 6.3)
  const lastFocusRef = useRef<HTMLElement | null>(null);
  // The coroner's tour, and the element that started it (focus returns there)
  const [tourOpen, setTourOpen] = useState(false);
  const tourOpenerRef = useRef<HTMLElement | null>(null);
  // Gmail for this visit only: the token and results are never saved
  const [gmailSession, setGmailSession] = useState<GmailSession | null>(null);
  const [examinedMail, setExaminedMail] = useState<string[]>([]);

  const applications = useLiveQuery(() => db.applications.toArray(), []);

  // Load settings from DB
  useEffect(() => {
    getSettings().then(setSettings).catch(console.error);
  }, []);

  // A saved "sound on" resumes at the first click or key press (browsers block it before)
  useEffect(() => {
    setSoundEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  // Once there is something to lose, ask the browser to keep this site's data
  // even when the disk runs low (asked once per visit; Firefox may ask the user)
  const persistenceAsked = useRef(false);
  useEffect(() => {
    if (!persistenceAsked.current && applications && applications.length > 0) {
      persistenceAsked.current = true;
      void requestPersistentStorage();
    }
  }, [applications]);

  async function handleUpdateSettings(patch: Partial<AppSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    await updateSettings(patch);
  }

  // ── The demo graveyard ─────────────────────────────────────────────────────

  async function handleLoadDemo() {
    const all = await db.applications.toArray();
    const hasDemo = all.some((a) => a.demo === true);
    if (hasDemo) {
      if (
        !window.confirm(
          "Reset the demo graveyard? Its fictional records go back to how they started. Your own applications are untouched."
        )
      )
        return;
    } else if (all.length > 0) {
      if (
        !window.confirm(
          `Add the demo graveyard (${DEMO_SIZE} fictional applications) beside your own? You can clear it later with one click.`
        )
      )
        return;
    }
    try {
      await loadDemoGraveyard();
    } catch {
      alert("The gravedigger dropped his spade. Try loading the demo again.");
      return;
    }
    if (settings.tourSeen !== true) {
      setDashboardOpen(false);
      startTour();
    }
  }

  // ── The coroner's tour ─────────────────────────────────────────────────────

  function startTour() {
    if (modal.type !== "none") return;
    tourOpenerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDashboardOpen(false);
    setTourOpen(true);
  }

  function endTour() {
    setTourOpen(false);
    void handleUpdateSettings({ tourSeen: true });
    requestAnimationFrame(() => {
      const el = tourOpenerRef.current;
      if (el?.isConnected) el.focus();
    });
  }

  async function handleClearDemo() {
    await clearDemoGraveyard();
  }

  // ── Opening and closing dialogs ────────────────────────────────────────────

  function openModal(state: ModalState) {
    // Only from the page: a dialog opened from inside another keeps the first opener
    if (modal.type === "none" && document.activeElement instanceof HTMLElement) {
      lastFocusRef.current = document.activeElement;
    }
    setModal(state);
  }

  function closeModal() {
    setModal({ type: "none" });
    // After the dialog unmounts; skip if the opener is gone (e.g. a deleted grave)
    requestAnimationFrame(() => {
      const el = lastFocusRef.current;
      if (el?.isConnected) el.focus();
    });
  }

  // ── AI requests ────────────────────────────────────────────────────────────

  /**
   * The user's own provider and key, added to every AI request body
   * (bring-your-own-key Requirement 4). Nothing is sent when no key is saved,
   * and the server then uses its own Anthropic key.
   */
  function aiCredentials(): { provider?: string; userApiKey?: string } {
    return settings.userApiKey
      ? { provider: settings.aiProvider ?? "anthropic", userApiKey: settings.userApiKey }
      : {};
  }

  // ── Application CRUD ───────────────────────────────────────────────────────

  async function handleSaveApplication(patch: Partial<Application>) {
    if (modal.type === "edit" && modal.app.id != null) {
      // The form already works out a grave's resurrection date from its date of
      // death and cooldown, and clears the death fields of a revived application
      await db.applications.update(modal.app.id, patch);
    } else {
      // Build the new record via buildNewApplication to centralise death-field logic.
      // A pasted-email form arrives here prefilled; nothing else differs.
      const fields: NewApplicationFields = {
        company: (patch.company ?? "") as string,
        role: (patch.role ?? "") as string,
        dateApplied: (patch.dateApplied ?? getLocalDateString()) as string,
        stage: patch.stage ?? "Applied",
        status: (patch.status === "Rejected" ? "Rejected" : "Active") as "Active" | "Rejected",
        notes: (patch.notes ?? "") as string,
        rejectionEmail: (patch.rejectionEmail ?? "") as string,
        cooldownMonths: patch.cooldownMonths ?? settings.defaultCooldownMonths,
        // Map dateOfDeath (set by form for Rejected) to rejectionDate
        rejectionDate: patch.dateOfDeath,
      };
      const newApp = buildNewApplication(fields, settings);
      await db.applications.add(newApp as Application);
    }
    closeModal();
  }

  // ── Autopsy ────────────────────────────────────────────────────────────────

  async function handleRequestAutopsy(app: Application): Promise<void> {
    if (app.id == null) throw new Error("Application has no ID");

    const res = await fetch("/api/autopsy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: app.role,
        company: app.company,
        stage: app.stageOfDeath ?? app.stage,
        notes: app.notes,
        rejectionEmail: app.rejectionEmail,
        ...aiCredentials(),
      }),
    });

    // A platform timeout returns an HTML page, not JSON
    const data = await res.json().catch(() => ({}));

    if (!res.ok || data.error) {
      const errMsg =
        data.error ??
        "The coroner took too long and left the morgue. Try again in a moment.";
      setModal((prev) =>
        isAutopsyOf(prev, app.id) ? { ...prev, error: errMsg } : prev
      );
      throw new Error(errMsg);
    }

    await db.applications.update(app.id, { autopsy: data });

    // Show the report, but only if its dialog is still open: the user may have
    // closed it, or opened another, while the coroner was working
    const updated = await db.applications.get(app.id);
    if (updated) {
      setModal((prev) => (isAutopsyOf(prev, app.id) ? { type: "autopsy", app: updated } : prev));
    }
  }

  // ── Rejection email intake ─────────────────────────────────────────────────

  async function handleParseRejection(email: string): Promise<ParsedRejection> {
    const res = await fetch("/api/parse-rejection", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, ...aiCredentials() }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(
        data.error ??
          "The coroner took too long and left the morgue. Try again in a moment."
      );
    }
    if (!validateParsedRejection(data)) {
      throw new Error(
        "The examination was inconclusive — the email did not yield a readable report. Try again or fill in the fields manually."
      );
    }
    return data;
  }

  // ── Mark as Rejected ───────────────────────────────────────────────────────

  async function handleMarkRejected(app: Application, date: string, rejectionEmail?: string) {
    if (app.id == null) return;
    const patch = buildMarkRejectedPatch(app, date);
    if (Object.keys(patch).length === 0) return; // invalid transition, no-op
    // The pasted email feeds the autopsy; buildMarkRejectedPatch itself is unchanged
    await db.applications.update(
      app.id,
      rejectionEmail ? { ...patch, rejectionEmail } : patch
    );
    closeModal();
  }

  // ── One-click progress ─────────────────────────────────────────────────────

  async function handleAdvanceStage(app: Application) {
    if (app.id == null) return;
    const patch = buildAdvanceStagePatch(app);
    if (Object.keys(patch).length === 0) return; // not Active, or already at the final round
    await db.applications.update(app.id, patch);
    playHeartbeat(); // it lives on
    // Keep the dialog open on the new stage, only if it is still this application's
    const updated = await db.applications.get(app.id);
    if (updated) {
      setModal((prev) => (isAutopsyOf(prev, app.id) ? { type: "autopsy", app: updated } : prev));
    }
  }

  async function handleMarkOffer(app: Application) {
    if (app.id == null) return;
    const patch = buildOfferPatch(app);
    if (Object.keys(patch).length === 0) return; // only an Active application can become an offer
    await db.applications.update(app.id, patch);
    closeModal();
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  async function handleDelete(app: Application) {
    if (app.id == null) return;
    await db.applications.delete(app.id);
    closeModal();
  }

  // ── Ghost actions ──────────────────────────────────────────────────────────
  async function handleDraftFollowUp(app: Application): Promise<void> {
    if (app.id == null) throw new Error("Application has no ID");

    const res = await fetch("/api/follow-up", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: app.role,
        company: app.company,
        stage: app.stage,
        daysSince: daysSince(app.lastUpdated),
        notes: app.notes,
        ...aiCredentials(),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(
        data.error ??
          "The ghost's quill froze mid-sentence. Try drafting again in a moment."
      );
    }

    await db.applications.update(app.id, { ghostFollowUpDraft: data.draft });

    // Only into the ghost's dialog, if it is still open
    const updated = await db.applications.get(app.id);
    if (updated) {
      setModal((prev) =>
        prev.type === "ghost" && prev.app.id === app.id ? { type: "ghost", app: updated } : prev
      );
    }
  }

  async function handleMarkAlive(app: Application) {
    if (app.id == null) return;
    await db.applications.update(app.id, buildMarkAlivePatch(app));
    playHeartbeat(); // it lives
    closeModal();
  }

  async function handleBuryGhost(app: Application) {
    if (app.id == null) return;
    await db.applications.update(app.id, buildBuryGhostPatch(app));
    closeModal();
  }

  // ── Resurrection ───────────────────────────────────────────────────────────

  async function handleResurrect(grave: Application, checklist: boolean[]) {
    if (grave.id == null) return;
    // Each grave rises once: a second click, or a second tab, adds nothing
    const alreadyRisen = await db.applications.filter((a) => a.parentGraveId === grave.id).count();
    if (alreadyRisen === 0) {
      const newApp = buildResurrectedApplication(grave, checklist);
      await db.applications.add(newApp as Application);
      playResurrection();
    }
    closeModal();
  }

  /** Saves a risen application's ticks on its prevention plan */
  async function handleSavePlanChecklist(app: Application, checklist: boolean[]) {
    if (app.id == null) return;
    await db.applications.update(app.id, { preventionPlanChecklist: checklist });
  }

  // ── The coroner's verdict across autopsies ────────────────────────────────

  async function handleRequestVerdict(): Promise<void> {
    const cases = buildVerdictCases(applications ?? []);
    const res = await fetch("/api/verdict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cases, ...aiCredentials() }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(
        data.error ?? "The coroner took too long and left the morgue. Try again in a moment."
      );
    }
    if (!validateVerdict(data)) {
      throw new Error("The coroner could not reach a verdict — the evidence would not settle. Try again.");
    }
    await handleUpdateSettings({
      verdict: {
        pattern: data.pattern,
        verdict: data.verdict,
        advice: data.advice,
        basedOn: cases.length,
        at: new Date().toISOString(),
      },
    });
  }

  // ── Routing helpers ────────────────────────────────────────────────────────

  function handleTombstoneClick(app: Application) {
    openModal({ type: "autopsy", app });
  }

  function handleGhostClick(app: Application) {
    if (isGhost(app, settings.ghostThresholdDays)) {
      openModal({ type: "ghost", app });
    } else {
      openModal({ type: "autopsy", app });
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      {/* Skip to content link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-grave-glow focus:text-white focus:rounded"
      >
        Skip to main content
      </a>

      <Toolbar
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onAddNew={() => openModal({ type: "new" })}
        onPasteEmail={() => openModal({ type: "intake" })}
        onCheckGmail={GOOGLE_CLIENT_ID ? () => openModal({ type: "gmail" }) : undefined}
        onLoadDemo={handleLoadDemo}
        onToggleDashboard={() => setDashboardOpen((v) => !v)}
        dashboardOpen={dashboardOpen}
      />

      <main id="main-content">
        {dashboardOpen ? (
          <div className="max-w-2xl mx-auto px-4 py-8">
            <Dashboard
              applications={applications ?? []}
              verdict={settings.verdict}
              onRequestVerdict={handleRequestVerdict}
            />
          </div>
        ) : (
          <GraveyardScene
            settings={settings}
            onTombstoneClick={handleTombstoneClick}
            onGhostClick={handleGhostClick}
            onAddNew={() => openModal({ type: "new" })}
            onPasteEmail={() => openModal({ type: "intake" })}
            onLoadDemo={handleLoadDemo}
            onClearDemo={handleClearDemo}
            onStartTour={startTour}
            onBackedUp={(maxId) =>
              handleUpdateSettings({ lastBackupMaxId: maxId, lastBackupAt: new Date().toISOString() })
            }
            dialogOpen={modal.type !== "none"}
          />
        )}
      </main>

      {/* ── Modals ──────────────────────────────────────────────────────────── */}

      {modal.type === "new" && (
        <Modal
          title={modal.initialValues ? "✉ Confirm the Evidence" : "✦ New Application"}
          onClose={closeModal}
          initialFocusSelector="input[type='text']"
        >
          {modal.confidence && (
            <div className="mb-4">
              <ConfidenceNote confidence={modal.confidence} />
            </div>
          )}
          <ApplicationForm
            initialValues={modal.initialValues}
            defaultCooldownMonths={settings.defaultCooldownMonths}
            onSave={handleSaveApplication}
            onCancel={closeModal}
          />
        </Modal>
      )}

      {modal.type === "intake" && (
        <RejectionIntakeModal
          applications={applications ?? []}
          onClose={closeModal}
          onParse={handleParseRejection}
          onMarkRejected={handleMarkRejected}
          onCreateNew={(initialValues, _pastedEmail, confidence) =>
            // The email is already in initialValues.rejectionEmail. Only if the
            // intake dialog is still open: it may have been closed mid-examination.
            setModal((prev) =>
              prev.type === "intake" ? { type: "new", initialValues, confidence } : prev
            )
          }
          initialEmail={modal.initialEmail}
        />
      )}

      {modal.type === "gmail" && GOOGLE_CLIENT_ID && (
        <GmailModal
          clientId={GOOGLE_CLIENT_ID}
          session={gmailSession}
          onSession={setGmailSession}
          handled={examinedMail}
          onExamine={(email) => {
            setExaminedMail((ids) => (ids.includes(email.id) ? ids : [...ids, email.id]));
            // Same flow as a pasted email; focus later returns to the Gmail button
            setModal({ type: "intake", initialEmail: email.text });
          }}
          onClose={closeModal}
        />
      )}

      {modal.type === "edit" && (
        <Modal
          title={`✏ Edit — ${modal.app.company}`}
          onClose={closeModal}
          initialFocusSelector="input[type='text']"
        >
          <ApplicationForm
            initial={modal.app}
            defaultCooldownMonths={settings.defaultCooldownMonths}
            onSave={handleSaveApplication}
            onCancel={closeModal}
          />
        </Modal>
      )}

      {modal.type === "autopsy" && (
        <AutopsyModal
          // A fresh dialog per application, so its local state never carries over
          key={modal.app.id}
          application={modal.app}
          onClose={closeModal}
          onRequestAutopsy={() => handleRequestAutopsy(modal.app)}
          onResurrect={() => openModal({ type: "resurrect", grave: modal.app })}
          onEdit={() => openModal({ type: "edit", app: modal.app })}
          autopsyError={modal.error}
          onMarkRejected={handleMarkRejected}
          onAdvanceStage={() => handleAdvanceStage(modal.app)}
          onMarkOffer={() => handleMarkOffer(modal.app)}
          onDelete={() => handleDelete(modal.app)}
          risenAs={applications?.find((a) => a.parentGraveId != null && a.parentGraveId === modal.app.id)}
          parentGrave={
            modal.app.parentGraveId != null
              ? applications?.find((a) => a.id === modal.app.parentGraveId)
              : undefined
          }
          onOpenApplication={(app) => setModal({ type: "autopsy", app })}
          onSavePlanChecklist={(checklist) => handleSavePlanChecklist(modal.app, checklist)}
          premonition={premonitionFor(modal.app, applications ?? [])}
        />
      )}

      {modal.type === "ghost" && (
        <GhostModal
          application={modal.app}
          onClose={closeModal}
          onDraftFollowUp={() => handleDraftFollowUp(modal.app)}
          onMarkAlive={() => handleMarkAlive(modal.app)}
          onBury={() => handleBuryGhost(modal.app)}
          onDelete={() => handleDelete(modal.app)}
        />
      )}

      {modal.type === "resurrect" && (
        <ResurrectionModal
          grave={modal.grave}
          onConfirm={(checklist) => handleResurrect(modal.grave, checklist)}
          onCancel={closeModal}
        />
      )}

      {tourOpen && <CoronerTour steps={TOUR_STEPS} onEnd={endTour} />}
    </>
  );
}
