"use client";

import { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, getSettings, updateSettings } from "@/lib/db";
import {
  computeResurrectionDate,
  isGhost,
  DEFAULT_SETTINGS,
} from "@/lib/types";
import type { Application, AppSettings } from "@/lib/types";

import { GraveyardScene } from "@/components/graveyard/GraveyardScene";
import { Toolbar } from "@/components/ui/Toolbar";
import { Modal } from "@/components/modals/Modal";
import { ApplicationForm } from "@/components/forms/ApplicationForm";
import { AutopsyModal } from "@/components/modals/AutopsyModal";
import { GhostModal } from "@/components/modals/GhostModal";
import { ResurrectionModal } from "@/components/modals/ResurrectionModal";
import { Dashboard } from "@/components/dashboard/Dashboard";

type ModalState =
  | { type: "none" }
  | { type: "new" }
  | { type: "edit"; app: Application }
  | { type: "autopsy"; app: Application; error?: string }
  | { type: "ghost"; app: Application }
  | { type: "resurrect"; grave: Application }
  | { type: "dashboard" };

export default function Home() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [modal, setModal] = useState<ModalState>({ type: "none" });
  const [dashboardOpen, setDashboardOpen] = useState(false);

  const applications = useLiveQuery(() => db.applications.toArray(), []);

  // Load settings from DB
  useEffect(() => {
    getSettings().then(setSettings).catch(console.error);
  }, []);

  async function handleUpdateSettings(patch: Partial<AppSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    await updateSettings(patch);
  }

  // ── Application CRUD ───────────────────────────────────────────────────────

  async function handleSaveApplication(patch: Partial<Application>) {
    if (modal.type === "edit" && modal.app.id != null) {
      await db.applications.update(modal.app.id, patch);
    } else {
      await db.applications.add({
        ...(patch as Application),
        status: "Active",
        lastUpdated: new Date().toISOString(),
        cooldownMonths: settings.defaultCooldownMonths,
      });
    }
    setModal({ type: "none" });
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
      }),
    });

    const data = await res.json();

    if (!res.ok || data.error) {
      const errMsg = data.error ?? "Autopsy request failed";
      setModal((prev) =>
        prev.type === "autopsy" ? { ...prev, error: errMsg } : prev
      );
      throw new Error(errMsg);
    }

    // Clamp epitaph
    if (data.epitaph && data.epitaph.length > 60) {
      data.epitaph = data.epitaph.slice(0, 57) + "...";
    }

    await db.applications.update(app.id, { autopsy: data });

    // Refresh modal with updated app
    const updated = await db.applications.get(app.id);
    if (updated) setModal({ type: "autopsy", app: updated });
  }

  // ── Ghost actions ──────────────────────────────────────────────────────────

  async function handleDraftFollowUp(app: Application): Promise<void> {
    if (app.id == null) throw new Error("Application has no ID");

    const daysSince = Math.floor(
      (Date.now() - new Date(app.lastUpdated).getTime()) / 86400000
    );

    const res = await fetch("/api/follow-up", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: app.role,
        company: app.company,
        stage: app.stage,
        daysSince,
        notes: app.notes,
      }),
    });

    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error ?? "Draft failed");

    await db.applications.update(app.id, { ghostFollowUpDraft: data.draft });

    const updated = await db.applications.get(app.id);
    if (updated) setModal({ type: "ghost", app: updated });
  }

  async function handleMarkAlive(app: Application) {
    if (app.id == null) return;
    await db.applications.update(app.id, {
      status: "Active",
      lastUpdated: new Date().toISOString(),
    });
    setModal({ type: "none" });
  }

  async function handleBuryGhost(app: Application) {
    if (app.id == null) return;
    const now = new Date().toISOString().split("T")[0];
    await db.applications.update(app.id, {
      status: "Ghosted",
      dateOfDeath: now,
      stageOfDeath: app.stage,
      resurrectionDate: computeResurrectionDate(now, app.cooldownMonths),
      lastUpdated: new Date().toISOString(),
    });
    setModal({ type: "none" });
  }

  // ── Resurrection ───────────────────────────────────────────────────────────

  async function handleResurrect(grave: Application, checklist: boolean[]) {
    if (grave.id == null) return;

    const now = new Date().toISOString();
    const newApp: Omit<Application, "id"> = {
      company: grave.company,
      role: grave.role,
      dateApplied: now.split("T")[0],
      stage: "Applied",
      status: "Active",
      notes: "",
      rejectionEmail: "",
      cooldownMonths: grave.cooldownMonths,
      lastUpdated: now,
      parentGraveId: grave.id,
      preventionPlanChecklist: checklist,
    };

    await db.applications.add(newApp as Application);
    setModal({ type: "none" });
  }

  // ── Routing helpers ────────────────────────────────────────────────────────

  function handleTombstoneClick(app: Application) {
    setModal({ type: "autopsy", app });
  }

  function handleGhostClick(app: Application) {
    if (isGhost(app, settings.ghostThresholdDays)) {
      setModal({ type: "ghost", app });
    } else {
      setModal({ type: "autopsy", app });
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
        onAddNew={() => setModal({ type: "new" })}
        onToggleDashboard={() => setDashboardOpen((v) => !v)}
        dashboardOpen={dashboardOpen}
      />

      <main id="main-content" className="pt-12">
        {dashboardOpen ? (
          <div className="max-w-2xl mx-auto px-4 py-8">
            <Dashboard applications={applications ?? []} />
          </div>
        ) : (
          <GraveyardScene
            settings={settings}
            onTombstoneClick={handleTombstoneClick}
            onGhostClick={handleGhostClick}
            onAddNew={() => setModal({ type: "new" })}
          />
        )}
      </main>

      {/* ── Modals ──────────────────────────────────────────────────────────── */}

      {modal.type === "new" && (
        <Modal title="✦ New Application" onClose={() => setModal({ type: "none" })}>
          <ApplicationForm
            defaultCooldownMonths={settings.defaultCooldownMonths}
            onSave={handleSaveApplication}
            onCancel={() => setModal({ type: "none" })}
          />
        </Modal>
      )}

      {modal.type === "edit" && (
        <Modal
          title={`✏ Edit — ${modal.app.company}`}
          onClose={() => setModal({ type: "none" })}
        >
          <ApplicationForm
            initial={modal.app}
            defaultCooldownMonths={settings.defaultCooldownMonths}
            onSave={handleSaveApplication}
            onCancel={() => setModal({ type: "none" })}
          />
        </Modal>
      )}

      {modal.type === "autopsy" && (
        <AutopsyModal
          application={modal.app}
          onClose={() => setModal({ type: "none" })}
          onRequestAutopsy={() => handleRequestAutopsy(modal.app)}
          onResurrect={() =>
            setModal({ type: "resurrect", grave: modal.app })
          }
          onEdit={() => setModal({ type: "edit", app: modal.app })}
          autopsyError={modal.error}
        />
      )}

      {modal.type === "ghost" && (
        <GhostModal
          application={modal.app}
          onClose={() => setModal({ type: "none" })}
          onDraftFollowUp={() => handleDraftFollowUp(modal.app)}
          onMarkAlive={() => handleMarkAlive(modal.app)}
          onBury={() => handleBuryGhost(modal.app)}
        />
      )}

      {modal.type === "resurrect" && (
        <ResurrectionModal
          grave={modal.grave}
          onConfirm={(checklist) => handleResurrect(modal.grave, checklist)}
          onCancel={() => setModal({ type: "none" })}
        />
      )}
    </>
  );
}
