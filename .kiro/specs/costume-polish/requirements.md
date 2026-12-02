# Requirements: Costume Polish

## Introduction

The UI code violates `spooky-ui.md` in four concrete ways: inline hex strings instead of `grave-*` Tailwind classes, tombstone labels so small they breach 4.5:1 contrast for small text, `aria-label` values that don't follow the steering format, and landmark/focus-management bugs in `GraveyardScene` and `Modal`. This spec fixes all four without changing any visual appearance that already works.

## Glossary

- **Inline hex** — a hex colour literal inside a `style={{ color: "…" }}` or similar inline style, as opposed to a Tailwind `text-grave-*` class.
- **New token** — a `grave-*` colour added to `tailwind.config.ts` to represent a shade that is used in the code but has no token yet.
- **Coroner-paper zone** — elements that carry the `.coroner-paper` CSS class. They sit on a light background (`#f5f0e0`) and are intentionally outside the dark `grave-*` theme; inline styles there are exempt from this spec.
- **WCAG AA** — 4.5:1 contrast ratio for text smaller than 18 pt normal / 14 pt bold.
- **Landmark** — an ARIA landmark role (`main`, `banner`, `navigation`, etc.). The HTML spec requires landmarks not to be nested inside incompatible parents.

---

## Requirements

### Requirement 1: New Tailwind tokens for missing shades

**User Story:** As a developer, I want every colour used for text to have a named `grave-*` token so that I can find and change it in one place.

#### Acceptance Criteria

1. `tailwind.config.ts` SHALL add the following tokens under `theme.extend.colors.grave`, each at the hex value shown:
   - `muted`: `#8888a8` — general muted text, secondary labels, hint text (contrast 5.77:1 on `grave-bg`)
   - `dim`: `#7878a8` — de-emphasised body text, toolbar secondary buttons, `×` close button (contrast 4.75:1 on `grave-bg`)
   - `subtle`: `#7888a8` — ghost-panel secondary text, slightly bluer muted (contrast 5.54:1 on `grave-bg`)
   - `label`: `#9898b8` — form field labels, section sub-labels (contrast 7.07:1 on `grave-bg`)
   - `lift`: `#c8a8ff` — resurrection / active accent text, lighter purple (contrast 9.88:1 on `grave-bg`)
   - `rise`: `#e08080` — danger / rejection text on dark, lighter red (contrast 7.12:1 on `grave-bg`)
   - `reject`: `#e06060` — Rejected status badge text (contrast 5.65:1 on `grave-bg`)
   - `alive`: `#6acc7a` — Active / "Still Alive" text (contrast 9.90:1 on `grave-bg`)
   - `green`: `#4a8a5a` — Active section headings, offer text (contrast 4.77:1 on `grave-bg`)
2. No existing token SHALL be changed or removed.
3. `spooky-ui.md` SHALL be updated to list all nine new tokens alongside their intended uses, in the "Colours and fonts" section.

---

### Requirement 2: Replace inline hex colours with grave-* classes

**User Story:** As a developer, I want components to use Tailwind utility classes rather than inline hex values so that the colour system is centrally controlled and easy to audit.

#### Acceptance Criteria

1. Every inline `style={{ color: "#…" }}` on a text element (not in the coroner-paper zone) in the following files SHALL be replaced with the equivalent `text-grave-*` Tailwind class:
   - `components/graveyard/Tombstone.tsx`
   - `components/graveyard/GraveyardScene.tsx`
   - `components/modals/AutopsyModal.tsx`
   - `components/modals/GhostModal.tsx`
   - `components/modals/Modal.tsx`
   - `components/modals/ResurrectionModal.tsx`
   - `components/forms/ApplicationForm.tsx`
   - `components/ui/Toolbar.tsx`
   - `components/ui/DeleteButton.tsx`
   - `components/dashboard/Dashboard.tsx`
2. The two inline hex colours that **fail** WCAG AA when used as text SHALL be replaced with passing equivalents:
   - `#4a4a6a` (contrast 2.33:1 on `grave-bg`) — replace with `text-grave-muted` wherever it is used as text colour.
   - `#7c5cbf` used as a text colour for statistics numbers in `Dashboard.tsx` and `GraveyardScene.tsx` — replace with `text-grave-glow` (contrast 5.67:1).
3. `grave-blood` (`#8b1a1a`), `grave-moss` (`#2d5a3d`), `grave-accent` (`#7c5cbf`), and similar tokens that the steering file already describes as "for borders, fills and icons only" SHALL continue to be used for borders, fills, SVG fills, and decorative icon spans — not as foreground text colour on readable prose. This is a documentation constraint only; inline SVG fill attributes are exempt from the class-replacement rule.
4. Inline styles that set `background`, `border`, `boxShadow`, or `opacity` are **not** in scope for this requirement (Tailwind has no token for every RGBA border colour and gradient). Only `color` on text elements must move to Tailwind classes.
5. The coroner-paper zone (elements with class `.coroner-paper` and their direct children inside `AutopsyModal.tsx`) is **exempt** from this requirement. The light-background typography there (`#1a1008`, `#6a4a08`, `#3a2008`) are intentional departures from the dark theme and do not need tokens.
6. After the replacements, running `npm run lint` SHALL produce zero errors.

---

### Requirement 3: Tombstone and ghost label font sizes

**User Story:** As a user of assistive technology (or simply a user with normal vision on a small screen), I want tombstone and ghost labels large enough to read without squinting.

#### Acceptance Criteria

1. All text inside `Tombstone.tsx` and `GhostFigure` in `Tombstone.tsx` that is currently set to `fontSize: "9px"` or `fontSize: "10px"` via inline style SHALL have that override removed. The minimum rendered size SHALL be 12 px (Tailwind `text-xs`).
2. No text inside a tombstone or ghost figure SHALL use `fontSize` as an inline style. Use only Tailwind text-size classes.
3. Tombstones SHALL be allowed to grow in width to fit their content. Where a fixed pixel width (e.g. `w-24`, `w-20`, `w-28`) is set on the tombstone container, it SHALL be replaced with `min-w-` of the same value and no maximum, or with `w-fit min-w-24` as appropriate, so a long company name is not silently truncated.
4. `truncate` on the company name and role inside a tombstone SHALL be removed; long names SHALL wrap rather than be cut off. The tombstone shape SHALL grow to accommodate the text.
5. The ghost figure's company and role text SHALL also have any `fontSize` inline style removed and use only Tailwind `text-xs` (12 px).

---

### Requirement 4: Correct aria-labels on tombstones and ghosts

**User Story:** As a keyboard or screen-reader user, I want tombstone and ghost buttons to announce the specific application they represent, in the format the product steering file defines.

#### Acceptance Criteria

1. The `Tombstone` button's `aria-label` SHALL follow this format exactly:
   - For a `Rejected` application with a `dateOfDeath`: `"Grave: {role} at {company}, rejected {formatLocalDate(dateOfDeath)}"`.
   - For a `Ghosted` application with a `dateOfDeath`: `"Grave: {role} at {company}, ghosted {formatLocalDate(dateOfDeath)}"`.
   - For a grave without a `dateOfDeath` (should not occur in practice, but guard it): `"Grave: {role} at {company}"`.
   - When the grave is ready to resurrect, append `", ready to resurrect"` to the label.
   - When the grave has already risen as a new application, append `", risen again as a new application"` instead (a risen grave is never announced as ready to resurrect).
   - `{formatLocalDate(dateOfDeath)}` is the date as last saved, so a date of death corrected in the edit form is announced as corrected.
2. The `GhostFigure` button's `aria-label` SHALL follow this format:
   - `"Ghost: {role} at {company}, silent {daysSilent} days"`.
3. Both labels SHALL use `formatLocalDate` from `lib/types.ts` for any displayed date, in its default format (month day, year).
4. The existing decorative `aria-label="Ready to resurrect"` on the `✦ Rise ✦` div inside `Tombstone` SHALL be removed; that information is already in the button's own `aria-label`. The div SHALL receive `aria-hidden="true"` instead.

---

### Requirement 5: Remove nested landmark roles from GraveyardScene

**User Story:** As a screen-reader user, I want the page's landmark structure to follow the HTML spec so navigation between landmarks works correctly.

#### Acceptance Criteria

1. `GraveyardScene.tsx` SHALL remove the `role="main"` attribute from its outermost container `<div>`. The `<main id="main-content">` already in `app/page.tsx` provides the main landmark.
2. The `<header role="banner">` inside `GraveyardScene.tsx` SHALL be changed to a plain `<div>` (or `<header>` without `role="banner"`). The page's `<body>` element implicitly provides the top-level document context; a banner inside a `<main>` is an invalid ARIA pattern.
3. No other landmark roles in `GraveyardScene.tsx` (`role="status"` on the stats bar) need to be changed.
4. `app/page.tsx` SHALL keep its `<main id="main-content">` unchanged.

---

### Requirement 6: Modal focus management

**User Story:** As a keyboard user, I want modals to focus the first meaningful input or interactive element on open (not the × button), preserve focus when the page re-renders, and return focus to the button that opened the modal when it closes.

#### Acceptance Criteria

1. `Modal.tsx` SHALL accept an optional `initialFocusSelector?: string` prop. When provided, the modal SHALL focus the first element matching that CSS selector instead of the first focusable element in DOM order. When not provided, the existing behaviour (first focusable element) SHALL apply.
2. The focus-on-open `useEffect` in `Modal.tsx` SHALL have an empty dependency array `[]` so it runs exactly once on mount and does not re-run on re-renders (which currently moves focus every time any state in the modal updates).
3. Each caller that opens a modal SHALL pass a `ref` to the button it used, and restore focus to that button when the modal closes. The pattern is:
   - In `app/page.tsx`, each handler that sets `modal` to a non-`"none"` state SHALL record the currently focused element as `document.activeElement` into a `useRef<Element | null>`.
   - The `onClose` handler in `page.tsx` SHALL call `.focus()` on the recorded element (if it is an `HTMLElement`) before setting `modal` to `{ type: "none" }`.
4. `ApplicationForm` SHALL pass `initialFocusSelector="input[name='company']"` (or the equivalent first text input) to its parent modal via a prop. Because `ApplicationForm` is rendered inside a `<Modal>`, the `Modal` wrapping it SHALL receive `initialFocusSelector` pointing to the company input, so focus lands on the first field rather than the × button.
   - Specifically, in `app/page.tsx`, the `modal.type === "new"` and `modal.type === "edit"` render sites SHALL pass `initialFocusSelector="input[type='text']"` to `<Modal>`.
5. `AutopsyModal`, `GhostModal`, and `ResurrectionModal` do not contain form fields as first interactive element; for these, the existing first-focusable behaviour is acceptable and no `initialFocusSelector` is needed.

---

### Requirement 7: Verification

**User Story:** As a developer, I want to know the polish changes didn't break any existing tests or the build.

#### Acceptance Criteria

1. `npm run lint` SHALL exit with code 0 after all changes.
2. `npm run test` SHALL exit with code 0 (all 37 existing tests pass) after all changes.
3. `npm run build` SHALL exit with code 0 after all changes.
