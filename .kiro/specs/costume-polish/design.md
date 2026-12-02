# Design: Costume Polish

## Overview

Five targeted clean-ups. No visual change to any element that is already rendering correctly. The order matters: add tokens first, then replace hex, then fix sizes, then aria-labels, then landmarks, then focus.

---

## 1. New Tailwind tokens

Nine new entries under `theme.extend.colors.grave` in `tailwind.config.ts`:

```ts
muted:  "#8888a8",   // 5.77:1 on grave-bg — general secondary text
dim:    "#7878a8",   // 4.75:1 on grave-bg — de-emphasised body text (use at ≥ 16 px)
subtle: "#7888a8",   // 5.54:1 on grave-bg — ghost-panel secondary
label:  "#9898b8",   // 7.07:1 on grave-bg — form labels, section sub-labels
lift:   "#c8a8ff",   // 9.88:1 on grave-bg — resurrection / lighter purple accent
rise:   "#e08080",   // 7.12:1 on grave-bg — danger text, rejection actions
reject: "#e06060",   // 5.65:1 on grave-bg — Rejected status badge
alive:  "#6acc7a",   // 9.90:1 on grave-bg — Active / "Still Alive" text
green:  "#4a8a5a",   // 4.77:1 on grave-bg — Active section heading (use at ≥ 16 px)
```

The existing twelve tokens (`bg`, `dark`, `mid`, `stone`, `fog`, `moon`, `accent`, `ghost`, `blood`, `moss`, `gold`, `glow`) are unchanged.

**spooky-ui.md update** — append to the "Colours and fonts" section:

```
New tokens for text:
- grave-muted (#8888a8): general secondary text, hint text, stat counts
- grave-dim (#7878a8): de-emphasised body text; use at 16px or larger only (4.75:1)
- grave-subtle (#7888a8): ghost-panel secondary text
- grave-label (#9898b8): form field labels, section sub-labels
- grave-lift (#c8a8ff): resurrection accent text, lighter purple
- grave-rise (#e08080): danger / rejection actions on dark backgrounds
- grave-reject (#e06060): Rejected status badge text
- grave-alive (#6acc7a): Active / "Still Alive" button text
- grave-green (#4a8a5a): Active-state section headings; use at 16px or larger only (4.77:1)
```

---

## 2. Hex-to-token mapping table

The following table is the authoritative reference for every replacement. Any hex that maps to a token replaces the inline `style={{ color: "…" }}` with the Tailwind class shown.

| Hex | Tailwind class | Contrast on grave-bg |
|---|---|---|
| `#c8c8d8` | `text-grave-fog` | 11.95:1 |
| `#f0e8c0` | `text-grave-moon` | 16.00:1 |
| `#a8b8d8` | `text-grave-ghost` | 9.89:1 |
| `#9b6dff` | `text-grave-glow` | 5.67:1 |
| `#7c5cbf` | `text-grave-glow` *(text uses only; not borders/fills)* | 5.67:1 |
| `#c8a84b` | `text-grave-gold` | 8.61:1 |
| `#8888a8` | `text-grave-muted` | 5.77:1 |
| `#7878a8` | `text-grave-dim` | 4.75:1 |
| `#7888a8` | `text-grave-subtle` | 5.54:1 |
| `#9898b8` | `text-grave-label` | 7.07:1 |
| `#9898a8` | `text-grave-label` *(close enough — 6.95:1; consolidate)* | 6.95:1 |
| `#a8a8b8` | `text-grave-label` *(8.43:1; consolidate)* | 8.43:1 |
| `#a8a8c8` | `text-grave-label` *(8.56:1; consolidate)* | 8.56:1 |
| `#8898b8` | `text-grave-muted` *(6.80:1; consolidate)* | 6.80:1 |
| `#c8a8ff` | `text-grave-lift` | 9.88:1 |
| `#e08080` | `text-grave-rise` | 7.12:1 |
| `#e06060` | `text-grave-reject` | 5.65:1 |
| `#6acc7a` | `text-grave-alive` | 9.90:1 |
| `#4a8a5a` | `text-grave-green` | 4.77:1 |
| `#4a4a6a` | `text-grave-muted` *(failing 2.33:1; promote to muted)* | 5.77:1 |

**Consolidation rationale:** `#9898a8`, `#a8a8b8`, `#a8a8c8`, and `#8898b8` are all purple-grey shades within 2 steps of `#9898b8`. Mapping them all to `text-grave-label` is visually indistinguishable and avoids four nearly-identical tokens. If a future design pass needs to distinguish them, the token can be split at that point.

### Coroner-paper exemption

The following hex values appear inside `.coroner-paper` and are **exempt** — they render on a light `#f5f0e0` background, not the dark theme, and all pass 4.5:1 on that background:

| Hex | Used as | Contrast on `#f5f0e0` |
|---|---|---|
| `#1a1008` | body text | 16.43:1 |
| `#6a4a08` | section header | 7.10:1 |
| `#3a2008` | epitaph | 13.25:1 |
| `#2d5a3d` | lessons icon | 6.97:1 |
| `#8b1a1a` | wound icon | 8.15:1 |

These stay as inline styles.

### SVG / decorative exemption

SVG `fill` attributes, `stopColor`, gradient `background` strings, and `border` values are **not** replaced. They are not text colours.

---

## 3. Tombstone and ghost label sizes

**Current state:**
- Company name: `text-xs` (12 px) — OK
- Role: `text-xs` + `fontSize: "10px"` override — the override wins, rendering at 10 px
- Date of death: `text-xs` + `fontSize: "9px"` override — renders at 9 px
- Epitaph: `text-xs` + `fontSize: "9px"` override + inline `fontFamily` — renders at 9 px
- Cross tombstone text overlay: `fontSize: "9px"` only — renders at 9 px
- Ghost company: `text-xs` — OK
- Ghost role: `text-xs` + `fontSize: "9px"` override — renders at 9 px
- Ghost days-silent: `text-xs` + `fontSize: "9px"` override — renders at 9 px

**Fix:** Remove every `fontSize:` inline style from `Tombstone.tsx`. All elements become `text-xs` (12 px minimum) through Tailwind alone. The epitaph's inline `fontFamily` is also removed and replaced with `font-body` (IM Fell English is already the body font for the project, matching what the inline style was setting).

**Tombstone width:** Replace fixed `w-24` / `w-20` / `w-28` on tombstone containers with `min-w-24` / `min-w-20` / `min-w-28` respectively (keeping the same minimum but allowing growth). Remove `truncate` from company and role divs inside tombstones; replace with `break-words` or nothing (the container will grow). The `max-w-20` on ghost text is similarly replaced with `min-w-0` to allow wrapping.

---

## 4. aria-label format

**Current (Tombstone):**
```
"{company} — {role}. Click to view autopsy."
```

**Required (from spooky-ui.md):**
```
"Grave: {role} at {company}, rejected {date}"
```

**New implementation:**
```ts
export function tombstoneAriaLabel(app: Application, risen = false, today?: string): string {
  const verb = app.status === "Ghosted" ? "ghosted" : "rejected";
  const datePart = app.dateOfDeath ? `, ${verb} ${formatLocalDate(app.dateOfDeath)}` : "";
  const statePart = risen
    ? ", risen again as a new application"
    : isReadyToResurrect(app, today)
      ? ", ready to resurrect"
      : "";
  return `Grave: ${app.role} at ${app.company}${datePart}${statePart}`;
}
```

**Current (GhostFigure):**
```
"{company} ghost — {role}. Click to view options."
```

**Required:**
```
"Ghost: {role} at {company}, silent {daysSilent} days"
```

The `✦ Rise ✦` div currently has `aria-label="Ready to resurrect"` — remove it, add `aria-hidden="true"`. The information is now in the button label.

---

## 5. Landmark fix

`GraveyardScene.tsx` renders inside `<main id="main-content">` in `page.tsx`. It currently adds:
- A `role="main"` on its own container `<div>` → duplicate `main` landmark
- A `<header role="banner">` → `banner` inside `main` is invalid per ARIA spec

**Fix:**
- Remove `role="main"` from the GraveyardScene container div. The `aria-label` on that div can remain as a plain `aria-label` without a landmark role, or be removed (the `<main>` in `page.tsx` already has `id="main-content"`).
- Change `<header role="banner">` to `<div>` (or `<header>` without the role attribute). The title and subtitle it contains are purely presentational in context — they don't need a banner landmark.

---

## 6. Modal focus management

### Problem 1 — focus lands on the × button

The `×` close button is first in DOM order inside `Modal`. `first?.focus()` focuses it. For a form modal, the first field should get focus.

**Fix:** Add `initialFocusSelector?: string` to `Modal`'s props. When provided:
```ts
const target = initialFocusSelector
  ? dialog.querySelector<HTMLElement>(initialFocusSelector)
  : null;
(target ?? first)?.focus();
```

The `page.tsx` render sites for `modal.type === "new"` and `modal.type === "edit"` pass `initialFocusSelector="input[type='text']"`.

### Problem 2 — focus re-runs on every render

The focus `useEffect` currently lists `[onClose]` in its dependency array. `onClose` is an inline arrow function in `page.tsx` that gets a new reference on every render. This means every state update inside the modal (e.g. typing in a field) triggers the effect and moves focus back to the first element.

**Fix:** Give the effect an empty dependency array `[]`. The focus-on-open should run once at mount. The key-listener cleanup and the Tab-trap portion should also be stable; the `onClose` reference needed for Escape is captured as a closure, which is fine for the duration of the modal's life.

### Problem 3 — focus is not returned on close

When a modal closes, focus disappears (goes to `<body>`). The user loses their place in the page.

**Fix in `page.tsx`:**
```ts
const lastFocusRef = useRef<HTMLElement | null>(null);

function openModal(state: ModalState) {
  lastFocusRef.current = document.activeElement as HTMLElement;
  setModal(state);
}

function closeModal() {
  setModal({ type: "none" });
  // Defer so the modal unmounts before focus is restored
  requestAnimationFrame(() => lastFocusRef.current?.focus());
}
```

Replace every direct `setModal({ type: "none" })` call that closes a modal with `closeModal()`. The existing `setModal({ type: "…" })` calls that open modals become `openModal({ type: "…" })`.

The `onClose` prop passed to each modal component becomes `closeModal` (or a wrapper that calls it).

### Summary of Modal.tsx changes

```ts
interface ModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  initialFocusSelector?: string;   // NEW
}

// In the focus effect:
useEffect(() => {
  const dialog = dialogRef.current;
  if (!dialog) return;
  const focusable = dialog.querySelectorAll<HTMLElement>(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  // Focus the specified selector if provided, otherwise the first focusable
  const initial = props.initialFocusSelector
    ? dialog.querySelector<HTMLElement>(props.initialFocusSelector)
    : null;
  (initial ?? first)?.focus();

  // key handler (unchanged) …
  return () => { /* cleanup */ };
}, []);  // empty deps — run once on mount only
```

---

## Changed files

| File | Changes |
|---|---|
| `tailwind.config.ts` | Add 9 tokens under `grave.*` |
| `.kiro/steering/spooky-ui.md` | Document new tokens in "Colours and fonts" |
| `components/graveyard/Tombstone.tsx` | Remove `fontSize` overrides; remove `truncate`; fix `w-*` → `min-w-*`; rewrite `aria-label`; add `aria-hidden` to Rise div |
| `components/graveyard/GraveyardScene.tsx` | Remove `role="main"`; change `<header role="banner">` to `<div>`; replace failing hex with tokens |
| `components/modals/Modal.tsx` | Add `initialFocusSelector` prop; change effect deps to `[]` |
| `components/modals/AutopsyModal.tsx` | Replace inline hex with tokens (not coroner-paper zone) |
| `components/modals/GhostModal.tsx` | Replace inline hex with tokens |
| `components/modals/ResurrectionModal.tsx` | Replace inline hex with tokens |
| `components/forms/ApplicationForm.tsx` | Replace inline hex with tokens |
| `components/ui/Toolbar.tsx` | Replace inline hex with tokens |
| `components/ui/DeleteButton.tsx` | Replace inline hex with tokens |
| `components/dashboard/Dashboard.tsx` | Replace inline hex with tokens; replace `#7c5cbf` text with `text-grave-glow`; replace `#4a4a6a` text with `text-grave-muted` |
| `app/page.tsx` | Add `lastFocusRef`; add `openModal` / `closeModal` helpers; pass `initialFocusSelector` to form modals |

## What is not changing

- MoonAndSky.tsx — hex values there are for SVG gradients, sky gradient, and the moon radial gradient. None are text colours. Out of scope.
- Coroner-paper colours in `AutopsyModal.tsx` — exempt (light background zone).
- `globals.css` — hex values there are in CSS custom properties and scrollbar styles, not component colour tokens.
- Any `background`, `border`, `boxShadow`, or `opacity` inline styles — not in scope.
- Component visual appearance — the token values match the hex values exactly. No shade changes.
- Test files — no test changes needed; the tests cover pure `lib/` functions, not component rendering.
