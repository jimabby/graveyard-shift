---
inclusion: fileMatch
fileMatchPattern: ["components/**/*.tsx", "app/**/*.tsx", "app/globals.css", "tailwind.config.ts"]
---

# Spooky UI rules

This is a Costume Contest entry: the haunted look must be polished, and every spooky element must tell the user something about their data. Remove decoration that means nothing.

## What each element means
- Tombstone = rejected or ghosted application. Its style shows the stage of death: simple = Applied, cross = Recruiter screen, obelisk = Technical interview, ornate = Final round.
- Ghost = Active application with no update for the ghost threshold (default 30 days).
- Purple glow on a grave = ready to resurrect (today is on or after its resurrection date).
- Coroner's document = autopsy report, with the typed report text in font-mono. Its red rubber stamp shows the status: DECEASED (Rejected) or MISSING — PRESUMED DEAD (Ghosted); the case number is the application's id.

### Omens (the atmosphere follows the data)
Computed by pure, tested functions in lib/types.ts (computeOmens, graveWeathering, graveTilt, ghostPresence, risenGraveIds, graveyardAt). Explained in-app under "Reading the omens"; keep that key in step with this list.
- Moon colour = deaths in the last 30 days: pale (none), amber (1–2), blood red (3 or more). The stats bar states the number, so the meaning never depends on colour alone.
- A bleeding title = the same blood moon (3 or more deaths in 30 days). The blood stays clear of the subtitle.
- Eyes blinking in the dark at the page's edges = graves with no autopsy yet (up to four pairs); they close once the coroner examines them.
- Ravens circling the sky = Active applications still waiting for news, not yet ghosts (up to five).
- Fog thickness = number of ghosts (thin at none, full at three).
- Darkness at the screen's edges = share of applications that died.
- Earth and weathering = time since death: a fresh mound with mist rising behind the stone under 14 days; cracks after that; moss and a lean after 180 days.
- A skeletal hand clawing out of the ground = ready to resurrect.
- An open, empty grave (earth thrown up around a dark pit, labelled "☽ Risen") = it has risen: a new application was started from it. Each grave rises once, so the hand and glow are gone. The risen application shows "☽ Risen · done/total" among the living, for its prevention plan.
- A crystal ball (🔮) beside a living application = it has reached a stage where earlier applications died; open it for the coroner's warnings. Computed from stored autopsies by `premonitionFor`; no AI call.
- A ghost fades the longer it is silent; at twice the ghost threshold its eyes turn red and it glitches in and out.
- Interface feedback, not omens: a grave shudders on hover or focus (it can be opened), dialogs rise into view, and the coroner's tour dims the page and spotlights the part it is describing (components/ui/CoronerTour.tsx). The spotlight says nothing about the user's data, so it is not listed as an omen. It sits at z-40, above the toolbar and below dialogs, and under reduced motion it jumps between steps without transition.
- Walking through time (⏳ under the stats): the whole scene shows the graveyard as it stood on a past day (`graveyardAt`), so every omen above replays. A sepia tint and a gold banner with the date say it is the past. Lightning and sounds follow only real changes, so the walk is silent. Clicking anything in the past opens the real, current record.
- Lightning = a new grave just appeared. Never under prefers-reduced-motion, and never behind the centred title and stats.
- Dawn breaking (warm light flooding up the sky, a sun rising behind the graves, then night again) = an application has just become an offer. Not when a batch brings new graves at the same time (the demo, an import). Never under reduced motion.
- ECG trace = the coroner is examining (an AI request is running).

## Sound
- Off by default; the toolbar's 🔇/🔊 button switches it, and the choice is saved. Browsers only start audio on a click or key press, so a saved "on" waits for the first one.
- All sound is synthesised in lib/sound.ts with the Web Audio API: no audio files.
- Music: an original music-box waltz in A minor over wind and a low drone, with a distant bell now and then.
- Event sounds mean something too: thunder and a tolling bell for a new grave, a wail for a new ghost, a heartbeat for "Still Alive", a rising chime for a resurrection, a chisel's tap as a new epitaph is carved, a warm chord and arpeggio for the dawn of an offer.
- The coroner's voice: "🗣 Hear the coroner" (an autopsy) and "🗣 Hear the verdict" read aloud with the browser's own speech synthesis (lib/speech.ts), slow and low, in a British English voice where there is one. Only on request; closing the dialog or leaving the dashboard silences him. Nothing is sent anywhere.

## Carving
- A new epitaph (an autopsy that arrives while its stone stands) is carved into the stone letter by letter (components/ui/CarvedText.tsx), the letter under the chisel glowing gold. It waits while a dialog covers the scene, keeps its space so nothing shifts, gives screen readers the whole text, and simply appears under reduced motion.

## Colours and fonts
- Use only the grave-* colours and font-spooky / font-body / font-mono from tailwind.config.ts. Do not add new hex colours inline.
- Text on dark backgrounds: grave-fog, grave-moon, grave-ghost, grave-gold or grave-glow.
- grave-accent, grave-blood, grave-moss and grave-stone fail WCAG AA as small text on grave-bg (grave-accent is about 3.9:1, grave-blood about 2.1:1). Use them for borders, fills and icons only.
- IM Fell English is decorative: keep body text at least 16px.

### Text tokens (added by the costume-polish spec)
Contrast is on grave-bg (#0a0a0f).
- grave-muted (#8888a8, 5.77:1): general secondary text, hint text, stat labels
- grave-dim (#7878a8, 4.75:1): de-emphasised text; 16px or larger only
- grave-subtle (#7888a8, 5.54:1): ghost-panel secondary text
- grave-label (#9898b8, 7.07:1): form field labels, section sub-labels
- grave-lift (#c8a8ff, 9.88:1): resurrection and primary-button text
- grave-rise (#e08080, 7.12:1): danger and rejection actions
- grave-reject (#e06060, 5.65:1): Rejected status text
- grave-alive (#6acc7a, 9.90:1): Active / "Still Alive" text
- grave-green (#4a8a5a, 4.77:1): Active section headings; 16px or larger only
- On a tombstone (grave-stone, #2a2a3e) only grave-fog, grave-moon and grave-label reach 4.5:1. Use those for tombstone text.
- Text on the coroner's paper (.coroner-paper, light background) keeps its own dark inline colours.
- Fog, moon, stars and lightning stay behind the content layer and must never cover text or buttons.

## Accessibility (never remove)
- Every animation is turned off under prefers-reduced-motion.
- Everything works with the keyboard. Tombstones and ghosts are focusable buttons whose aria-label says what they are, e.g. "Grave: Product Designer at Phantom Analytics, rejected 3 Nov 2026".
- Sound effects and music are off by default, and the toggle says whether sound is on (aria-pressed).
- Lightning is one flash per new grave, never a repeating strobe.