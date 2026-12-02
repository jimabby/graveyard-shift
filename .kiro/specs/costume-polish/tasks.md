# Implementation Plan: Costume Polish

## Overview

Five clean-up areas, ordered so that the token foundation lands first (Tasks 1–2), then per-file hex replacements (Tasks 3–10), then the tombstone size/label fixes (Task 11), then landmarks (Task 12), then modal focus (Task 13), then verification (Task 14). Each task is independently shippable.

---

## Tasks

- [x] 1. Add nine new tokens to `tailwind.config.ts`
  - Under `theme.extend.colors.grave`, add: `muted: "#8888a8"`, `dim: "#7878a8"`, `subtle: "#7888a8"`, `label: "#9898b8"`, `lift: "#c8a8ff"`, `rise: "#e08080"`, `reject: "#e06060"`, `alive: "#6acc7a"`, `green: "#4a8a5a"`.
  - Do not change or remove any existing token.
  - _Requirements: 1.1, 1.2_

- [x] 2. Update `spooky-ui.md` to document the new tokens
  - In the "Colours and fonts" section, append the nine new tokens with their hex values, contrast ratios, and intended uses (see design.md "New tokens for text" block).
  - Note that `grave-dim` and `grave-green` must be used at 16 px or larger (they pass AA at that size, 4.75:1 and 4.77:1 respectively).
  - _Requirements: 1.3_

- [x] 3. Replace inline hex in `components/graveyard/GraveyardScene.tsx`
  - Apply the hex-to-token mapping from design.md.
  - `#f0e8c0` → `text-grave-moon` (title).
  - `#7878a8` → `text-grave-dim` (subtitle, ghost section description).
  - `#a8b8d8` → `text-grave-ghost` (ghost section heading, ghost count).
  - `#6878a8` → `text-grave-subtle` (ghost threshold text).
  - `#7868a8` → `text-grave-dim` (tombstones section heading, close enough shade).
  - `#4a8a5a` → `text-grave-green` (active section heading, active count).
  - `#8888a8` → `text-grave-muted` (stats bar base colour, button text).
  - `#f0e8c0` → `text-grave-moon` (total count).
  - `#7c5cbf` → `text-grave-glow` (graves count — was failing 3.89:1; now 5.67:1).
  - `#c8a84b` → `text-grave-gold` (offers count).
  - `#c8c8d8` → `text-grave-fog` (active row company name).
  - `#4a4a6a` → `text-grave-muted` (empty-state body text — was failing 2.33:1; now 5.77:1).
  - `#9b6dff` → `text-grave-glow` (empty-state CTA button text).
  - `#7888a8` → `text-grave-subtle` (active row date).
  - `#4a8a5a` or `#c8a84b` → `text-grave-green` / `text-grave-gold` on the ActiveRow status badge (conditional expression — convert to `className` with ternary).
  - _Requirements: 2.1, 2.2_

- [x] 4. Replace inline hex in `components/graveyard/Tombstone.tsx` (colour only — sizes handled in Task 11)
  - `#c8c8d8` → `text-grave-fog` (company name).
  - `#9898a8` → `text-grave-label` (role).
  - `#a8a8b8` → `text-grave-label` (date of death, epitaph).
  - `#9b6dff` → `text-grave-glow` (Rise indicator, ornate decoration when ready).
  - `#6a6a8e` → `text-grave-dim` (ornate decoration when not ready — closest dim token).
  - `#4a4a6e` → `text-grave-dim` (ornate side decorations when not ready).
  - `#a8b8d8` → `text-grave-ghost` (ghost figure company name).
  - `#7888a8` → `text-grave-subtle` (ghost figure role, days-silent).
  - Do not touch SVG `fill`, `stopColor`, or gradient `background` strings.
  - _Requirements: 2.1_

- [x] 5. Replace inline hex in `components/modals/Modal.tsx`
  - `#f0e8c0` → `text-grave-moon` (title).
  - `#7878a8` → `text-grave-dim` (× button).
  - _Requirements: 2.1_

- [x] 6. Replace inline hex in `components/modals/AutopsyModal.tsx` (non-paper zone)
  - `#c8c8d8` → `text-grave-fog` (role heading in app header).
  - `#8888a8` → `text-grave-muted` (company, meta row, notes, error area, close button).
  - `#8b4040` → keep as `style` (it's an icon span for `†`, not body text — border/icon use is permitted).
  - `#7878a8` → `text-grave-dim` (empty-state description).
  - `#c8a8ff` → `text-grave-lift` (request autopsy button).
  - `#9b6dff` → `text-grave-glow` (re-request button, resurrection date).
  - `#e08080` → `text-grave-rise` (error text, Mark-as-Rejected button, date picker label, confirm button).
  - Coroner-paper zone (class `.coroner-paper` and its descendants) — leave all inline styles unchanged.
  - _Requirements: 2.1, 2.5_

- [x] 7. Replace inline hex in `components/modals/GhostModal.tsx`
  - `#a8b8d8` → `text-grave-ghost` (role heading, days-silent count, follow-up draft text, follow-up heading).
  - `#7888a8` → `text-grave-subtle` (company, body copy, italic note, copy/redraft buttons).
  - `#8888a8` → `text-grave-muted` (days-silent label, error keep-button).
  - `#8898b8` → `text-grave-muted` (follow-up section heading and buttons — consolidate).
  - `#a8b8c8` → `text-grave-ghost` (draft text pre element — consolidate with ghost).
  - `#e08080` → `text-grave-rise` (error text, Bury button).
  - `#6acc7a` → `text-grave-alive` (Still Alive button).
  - `#e06060` → `text-grave-reject` (Bury button — use reject for the label, rise for the border/bg).
  - _Requirements: 2.1_

- [x] 8. Replace inline hex in `components/modals/ResurrectionModal.tsx`
  - `#c8a8ff` → `text-grave-lift` (company/role heading, Rise Again button).
  - `#7878a8` → `text-grave-dim` (intro paragraph, no-plan message, Not Yet button).
  - `#c8c8d8` → `text-grave-fog` (checklist item unchecked text).
  - `#8888a8` → `text-grave-muted` (Not Yet button).
  - `#6a7a6a` for checked item text — this is a desaturated muted green; use `text-grave-muted` and let `line-through` handle the visual de-emphasis.
  - _Requirements: 2.1_

- [x] 9. Replace inline hex in `components/forms/ApplicationForm.tsx`
  - `#a8a8c8` → `text-grave-label` (Cancel button).
  - `#c8a8ff` → `text-grave-lift` (Submit button).
  - `#9898b8` → `text-grave-label` (field labels).
  - `#8888a8` → `text-grave-muted` (hint text).
  - `#6acc7a` / `#e06060` / `#a8b8d8` / `#c8a84b` in `statusStyle` — replace with the appropriate token classes. Because `statusStyle` returns a `React.CSSProperties` object (used in `style=`), convert the colour portion to a `className` ternary instead, e.g. replace `color: active ? c.color : "#8888a8"` with a Tailwind class applied conditionally in the JSX.
  - `#8888a8` on inactive status button → `text-grave-muted`.
  - _Requirements: 2.1_

- [x] 10. Replace inline hex in `components/ui/Toolbar.tsx` and `components/ui/DeleteButton.tsx`
  - **Toolbar**: `#8888a8` → `text-grave-muted` (brand label, ghost-threshold label); `#a8a8c8` → `text-grave-label` (ghost-threshold input); `#c8a8ff` → `text-grave-lift` (primary button); `#7878a8` → `text-grave-dim` (secondary buttons).
  - **DeleteButton**: `#e08080` → `text-grave-rise` (all danger text); `#8888a8` → `text-grave-muted` (Keep button).
  - _Requirements: 2.1_

- [x] 11. Fix tombstone and ghost label sizes and tombstone widths
  - In `Tombstone.tsx`, remove every `fontSize: "9px"` and `fontSize: "10px"` inline style from text elements. Keep only Tailwind `text-xs` (12 px minimum). Affected elements: role div, date-of-death div, epitaph div, cross tombstone text overlay div, ghost figure role div, ghost figure days-silent div.
  - Remove the inline `fontFamily` style from the epitaph div; add `font-body` Tailwind class instead.
  - In `TombstoneShape` for `"simple"` and `"ornate"`: change `w-24` / `w-28` on the container to `min-w-24` / `min-w-28` (allow growth). For `"obelisk"` and `"cross"`: widen to `min-w-24` from `w-20` / `w-24` and remove any fixed height that would clip text.
  - Remove `truncate` from the company name and role divs inside all tombstone shapes. Text shall wrap using `break-words` on the container div instead.
  - For the ghost figure, replace `max-w-20` with `min-w-0 max-w-32` on the text container div so longer names get more room rather than being cut.
  - _Requirements: 3.1–3.5_

- [x] 12. Fix nested landmark roles in `GraveyardScene.tsx`
  - Remove `role="main"` from the outermost `<div>` (the one with `role="main"` and `aria-label="Graveyard — your rejected applications"`). Keep the `aria-label` only if a suitable role exists; since we're removing the landmark, also remove the `aria-label` from that div (the `<main>` in `page.tsx` has `id="main-content"` for skip-link targeting).
  - Change `<header className="text-center pt-10 pb-4 px-4" role="banner">` to `<div className="text-center pt-10 pb-4 px-4">`. The title and subtitle are presentational within the scene.
  - Leave `role="status"` on the `StatsBar` div unchanged.
  - _Requirements: 5.1–5.4_

- [x] 13. Fix `aria-label` on tombstones and ghosts, and fix Modal focus management
  - **Tombstone aria-label**: add an exported `tombstoneAriaLabel(app, risen = false, today?)` helper function at the top of `Tombstone.tsx` that constructs the steering-format label: `"Grave: {role} at {company}, {rejected|ghosted} {formatLocalDate(dateOfDeath)}"`, appending `", risen again as a new application"` when `risen`, otherwise `", ready to resurrect"` when `isReadyToResurrect(app, today)`. Use `app.status === "Ghosted" ? "ghosted" : "rejected"` for the verb.
  - **GhostFigure aria-label**: change to `"Ghost: {role} at {company}, silent {daysSilent} days"`. (Note: `daysSilent` is already computed inside the component.)
  - **Rise indicator**: change `aria-label="Ready to resurrect"` on the Rise div to `aria-hidden="true"`.
  - **Modal.tsx — `initialFocusSelector` prop**: add `initialFocusSelector?: string` to `ModalProps`. In the focus `useEffect`, attempt `dialog.querySelector<HTMLElement>(initialFocusSelector)` first; fall back to `first`. Change the effect's dependency array from `[onClose]` to `[]`.
  - **`app/page.tsx` — focus return on close**: add `const lastFocusRef = useRef<HTMLElement | null>(null)`. Add `openModal(state: ModalState)` that records `document.activeElement` and calls `setModal(state)`. Add `closeModal()` that calls `setModal({ type: "none" })` then `requestAnimationFrame(() => lastFocusRef.current?.focus())`. Replace all `setModal({ type: "none" })` calls that close a modal with `closeModal()`. Replace `setModal({ type: "new" })`, `setModal({ type: "edit", … })`, `setModal({ type: "autopsy", … })`, etc. with `openModal(…)`.
  - **Form modals**: in the `modal.type === "new"` and `modal.type === "edit"` render blocks in `page.tsx`, pass `initialFocusSelector="input[type='text']"` to `<Modal>`.
  - _Requirements: 4.1–4.4, 6.1–6.5_

- [x] 14. Verify — lint, test, build
  - Run `npm run lint` and confirm exit code 0.
  - Run `npm run test` and confirm all 37 tests pass.
  - Run `npm run build` and confirm exit code 0.
  - _Requirements: 7.1–7.3_

---

## Notes

- Task 1 must land before Tasks 3–11 (components reference the new token names).
- Task 2 (documentation) is independent and can land at any point.
- Tasks 3–10 (hex replacements) are independent of each other and can proceed in parallel.
- Task 11 (sizes) depends only on Task 4 (Tombstone colour pass) being done first if the same file is being edited, to avoid conflicts.
- Tasks 12 and 13 are independent.
- Task 14 must be the last task.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3", "4", "5", "6", "7", "8", "9", "10"] },
    { "id": 2, "tasks": ["11", "12", "13"] },
    { "id": 3, "tasks": ["14"] }
  ]
}
```

---

## Implementation notes

All tasks were implemented on 2026-12-01 with Claude Code (Claude Opus 5.5), not Kiro, because the Kiro credits had run out. This spec, written earlier, was followed as written except where noted.

Where the build differs from the spec, and why:

- **Small text:** `grave-dim` and `grave-green` are documented as "16px or larger only", so text under 16px that the mapping sent to them uses `grave-muted` or `grave-alive` instead.
- **Tombstone text:** on the stone itself (`grave-stone`, #2a2a3e) only `grave-fog` and `grave-label` reach 4.5:1, so all tombstone text uses those two. `spooky-ui.md` now says so.
- **Tombstone widths (3.3, 3.4):** `min-w-*` plus `max-w-44` rather than no maximum, so long names wrap instead of making very wide stones. The cross style is now a cross above a stone plaque that holds the text, because 12px text cannot fit inside an 18px cross bar.
- **Colours the mapping kept inline:** "† Died" in `AutopsyModal` and the "Most Common Fatal Wounds" heading used #8b4040, about 2.6:1 on their background; both now use `grave-rise`. The status badge's default Tailwind colours (`text-green-400` and so on) are now `grave-*` tokens.
- **Modal (6.2):** the Tab trap reads the focusable elements on each key press, because fields can appear after the dialog opens (the Mark as Rejected picker, for example). `onClose` is kept in a ref so the effect can run once.
- **Focus return (6.3):** `openModal` records the opener only when no dialog is open, so a dialog opened from inside another (autopsy → edit) returns focus to the original tombstone or button, not to a button that no longer exists.
- **Other accessibility fixes found on the way:** form labels now wrap their inputs (they were not associated before); the resurrection checklist shows a focus ring on its hidden checkboxes; checked checklist items no longer fade below 4.5:1 through opacity; the dashboard shows a message instead of a blank page when there are no graves; the ghost modal now shows an error when a redraft fails.
- **Verification (Requirement 7):** `npm run lint`, `npm run test` (52 tests, run in Sydney and New York time) and `npm run build` all pass.

### Updated after the build (2026-12-02)
Reviewed against the code. The colour tokens in `tailwind.config.ts` still match the design's token table, and the tombstone, modal and focus work is as described. What changed:
- **Tombstone label (Requirement 4.1):** `tombstoneAriaLabel` is exported and takes `risen` and `today`. A grave that has risen is announced as ", risen again as a new application" and never as ready to resurrect, and readiness is judged on the day shown (so the label is right while walking through time). The date in the label is the saved `dateOfDeath`. The edit form can now correct it, so the label follows the correction.
- **Tombstone style after an edit:** the stone's style comes from `stageOfDeath`, and an edit now sets `stageOfDeath` to the edited stage, so correcting the stage changes the stone. No requirement here changed.
