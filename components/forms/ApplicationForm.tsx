"use client";

import { useState } from "react";
import type {
  Application,
  ApplicationStage,
  ApplicationStatus,
  NewApplicationFields,
} from "@/lib/types";
import {
  isValidTransition,
  getLocalDateString,
  buildNewApplication,
  computeResurrectionDate,
} from "@/lib/types";

const STAGES: ApplicationStage[] = [
  "Applied",
  "Recruiter screen",
  "Technical interview",
  "Final round",
];

interface ApplicationFormProps {
  /** The application being edited */
  initial?: Application;
  /** Starting values for a new application, e.g. from a pasted rejection email */
  initialValues?: Partial<NewApplicationFields>;
  defaultCooldownMonths: number;
  onSave: (app: Partial<Application>) => void;
  onCancel: () => void;
}

export function ApplicationForm({
  initial,
  initialValues,
  defaultCooldownMonths,
  onSave,
  onCancel,
}: ApplicationFormProps) {
  const isEdit = !!initial?.id;
  // An edit wins over prefilled values (rejection-email-intake Requirement 6.2)
  const seed = initial ? undefined : initialValues;

  const [company, setCompany] = useState(initial?.company ?? seed?.company ?? "");
  const [role, setRole] = useState(initial?.role ?? seed?.role ?? "");
  const [dateApplied, setDateApplied] = useState(
    initial?.dateApplied ?? seed?.dateApplied ?? getLocalDateString()
  );
  const [stage, setStage] = useState<ApplicationStage>(
    initial?.stage ?? seed?.stage ?? "Applied"
  );
  const [status, setStatus] = useState<ApplicationStatus>(
    initial?.status ?? seed?.status ?? "Active"
  );
  const [notes, setNotes] = useState(initial?.notes ?? seed?.notes ?? "");
  const [rejectionEmail, setRejectionEmail] = useState(
    initial?.rejectionEmail ?? seed?.rejectionEmail ?? ""
  );
  const [cooldownMonths, setCooldownMonths] = useState(
    initial?.cooldownMonths ?? seed?.cooldownMonths ?? defaultCooldownMonths
  );
  const [rejectionDate, setRejectionDate] = useState(
    seed?.rejectionDate ?? getLocalDateString()
  );
  // Edit path: the day it died, when the edit is what kills it (Requirement 9)
  const [deathDate, setDeathDate] = useState(getLocalDateString());
  const [errors, setErrors] = useState<Record<string, string>>({});

  const allowedTransitions: ApplicationStatus[] = initial?.status
    ? (["Active", "Rejected", "Ghosted", "Offer"] as ApplicationStatus[]).filter(
        (s) => s === initial.status || isValidTransition(initial.status, s)
      )
    : ["Active", "Rejected"];

  const needsDeathDate =
    isEdit && (status === "Rejected" || status === "Ghosted") && !initial?.dateOfDeath;

  function validate() {
    const e: Record<string, string> = {};
    if (!company.trim()) e.company = "Company name is required.";
    if (!role.trim()) e.role = "Role is required.";
    if (!dateApplied) e.dateApplied = "Date applied is required.";
    if (cooldownMonths < 0 || cooldownMonths > 24)
      e.cooldownMonths = "Cooldown must be 0–24 months.";
    if (!isEdit && status === "Rejected" && !rejectionDate)
      e.rejectionDate = "Date rejected is required.";
    if (needsDeathDate && !deathDate) e.deathDate = "Date of death is required.";
    return e;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    if (!isEdit) {
      // New application — use buildNewApplication for clean, type-safe construction
      const result = buildNewApplication(
        {
          company: company.trim(),
          role: role.trim(),
          dateApplied,
          stage,
          status: status as "Active" | "Rejected",
          notes: notes.trim(),
          rejectionEmail: rejectionEmail.trim(),
          cooldownMonths,
          rejectionDate: status === "Rejected" ? rejectionDate : undefined,
        },
        { defaultCooldownMonths }
      );
      onSave(result);
      return;
    }

    const patch: Partial<Application> = {
      company: company.trim(),
      role: role.trim(),
      dateApplied,
      stage,
      status,
      notes: notes.trim(),
      rejectionEmail: rejectionEmail.trim(),
      cooldownMonths,
      lastUpdated: new Date().toISOString(),
    };

    // Moving to Rejected/Ghosted for the first time: record the chosen date of death.
    // An existing dateOfDeath is kept (Requirement 9.4).
    if (needsDeathDate) {
      patch.dateOfDeath = deathDate;
      patch.stageOfDeath = stage;
      patch.resurrectionDate = computeResurrectionDate(deathDate, cooldownMonths);
    }

    onSave(patch);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5"
      aria-label={isEdit ? "Edit application" : "New application"}
      noValidate
    >
      {/* Company + Role */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Company" error={errors.company} required>
          <input
            type="text"
            name="company"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className={inputCls(errors.company)}
            placeholder="Acme Corp"
            required
            aria-required="true"
          />
        </Field>
        <Field label="Role" error={errors.role} required>
          <input
            type="text"
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className={inputCls(errors.role)}
            placeholder="Senior Engineer"
            required
            aria-required="true"
          />
        </Field>
      </div>

      {/* Date + Stage */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Date Applied" error={errors.dateApplied} required>
          <input
            type="date"
            value={dateApplied}
            onChange={(e) => setDateApplied(e.target.value)}
            className={inputCls(errors.dateApplied)}
            required
            aria-required="true"
          />
        </Field>
        <Field label="Stage Reached">
          <select
            value={stage}
            onChange={(e) => setStage(e.target.value as ApplicationStage)}
            className={inputCls()}
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {/* Status — new: Active / Rejected; edit: all allowed transitions */}
      <Field label="Status" group>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Application status">
          {allowedTransitions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={`px-3 py-1.5 text-sm rounded-full transition-all duration-150 focus-visible:ring-2 focus-visible:ring-grave-glow ${
                status === s
                  ? `ring-2 ring-offset-1 ${STATUS_TEXT[s]}`
                  : "opacity-60 hover:opacity-100 text-grave-muted"
              }`}
              style={statusStyle(s, status === s)}
              aria-pressed={status === s}
            >
              {statusIcon(s)} {s}
            </button>
          ))}
        </div>
      </Field>

      {/* Date Rejected — only shown when creating a new Rejected application */}
      {!isEdit && status === "Rejected" && (
        <Field label="Date Rejected" error={errors.rejectionDate} required>
          <input
            type="date"
            value={rejectionDate}
            onChange={(e) => setRejectionDate(e.target.value)}
            className={inputCls(errors.rejectionDate)}
            required
            aria-required="true"
          />
        </Field>
      )}

      {/* Date of Death — shown when an edit first moves it to Rejected or Ghosted */}
      {needsDeathDate && (
        <Field label="Date of Death" error={errors.deathDate} required>
          <input
            type="date"
            value={deathDate}
            onChange={(e) => setDeathDate(e.target.value)}
            className={inputCls(errors.deathDate)}
            required
            aria-required="true"
          />
        </Field>
      )}

      {/* Notes */}
      <Field label="Notes">
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={`${inputCls()} resize-none`}
          rows={3}
          placeholder="Recruiter call went well, discussed salary range..."
        />
      </Field>

      {/* Rejection email */}
      <Field label="Rejection Email (optional — paste for a richer autopsy)">
        <textarea
          value={rejectionEmail}
          onChange={(e) => setRejectionEmail(e.target.value)}
          className={`${inputCls()} resize-none`}
          rows={4}
          placeholder="Thank you for your interest in..."
        />
      </Field>

      {/* Cooldown */}
      <Field
        label={`Resurrection cooldown: ${cooldownMonths} month${cooldownMonths !== 1 ? "s" : ""}`}
        error={errors.cooldownMonths}
        hint="How long before you may reapply to this company."
      >
        <input
          type="range"
          min={0}
          max={24}
          value={cooldownMonths}
          onChange={(e) => setCooldownMonths(Number(e.target.value))}
          className="w-full accent-grave-glow"
          aria-valuemin={0}
          aria-valuemax={24}
          aria-valuenow={cooldownMonths}
          aria-label={`Cooldown: ${cooldownMonths} months`}
        />
      </Field>

      {/* Actions */}
      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-5 py-2.5 text-sm rounded transition-colors duration-150 hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-label"
          style={{ border: "1px solid rgba(255,255,255,0.1)" }}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-5 py-2.5 text-sm rounded font-spooky tracking-wide transition-all duration-150 hover:scale-105 focus-visible:scale-105 focus-visible:ring-2 focus-visible:ring-grave-glow text-grave-lift"
          style={{
            background: "rgba(124,92,191,0.25)",
            border: "1px solid rgba(124,92,191,0.6)",
            boxShadow: "0 0 15px rgba(124,92,191,0.2)",
          }}
        >
          {isEdit ? "Save Changes" : "Add Application"}
        </button>
      </div>
    </form>
  );
}

function inputCls(error?: string) {
  return [
    "w-full px-3 py-2 text-sm rounded bg-white/5 border transition-colors duration-150",
    "placeholder-grave-dim text-grave-fog",
    "focus:outline-none focus:ring-2 focus:ring-grave-glow",
    error ? "border-red-500/60" : "border-white/10 hover:border-white/20",
  ].join(" ");
}

/**
 * A labelled field. The label wraps the input so screen readers announce it;
 * `group` is for a set of buttons, which a <label> must not wrap.
 */
function Field({
  label,
  children,
  error,
  hint,
  required,
  group,
}: {
  label: string;
  children: React.ReactNode;
  error?: string;
  hint?: string;
  required?: boolean;
  group?: boolean;
}) {
  const labelText = (
    <span className="block text-xs mb-1.5 font-spooky tracking-wide text-grave-label">
      {label}
      {required && <span className="ml-1 text-grave-rise" aria-hidden="true">*</span>}
    </span>
  );
  return (
    <div>
      {group ? (
        <>
          {labelText}
          {children}
        </>
      ) : (
        <label className="block">
          {labelText}
          {children}
        </label>
      )}
      {hint && !error && <p className="mt-1 text-xs text-grave-muted">{hint}</p>}
      {error && (
        <p className="mt-1 text-xs text-grave-rise" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const STATUS_TEXT: Record<ApplicationStatus, string> = {
  Active: "text-grave-alive",
  Rejected: "text-grave-reject",
  Ghosted: "text-grave-ghost",
  Offer: "text-grave-gold",
};

function statusStyle(
  s: ApplicationStatus,
  active: boolean
): React.CSSProperties {
  const colors: Record<ApplicationStatus, { bg: string; border: string }> = {
    Active: { bg: "rgba(74,138,90,0.2)", border: "rgba(74,138,90,0.6)" },
    Rejected: { bg: "rgba(139,26,26,0.2)", border: "rgba(139,26,26,0.6)" },
    Ghosted: { bg: "rgba(168,184,216,0.15)", border: "rgba(168,184,216,0.4)" },
    Offer: { bg: "rgba(200,168,75,0.2)", border: "rgba(200,168,75,0.6)" },
  };
  const c = colors[s];
  return {
    background: active ? c.bg : "transparent",
    border: `1px solid ${active ? c.border : "rgba(255,255,255,0.1)"}`,
  };
}

function statusIcon(s: ApplicationStatus): string {
  return { Active: "🌱", Rejected: "🪦", Ghosted: "👻", Offer: "🎉" }[s];
}
