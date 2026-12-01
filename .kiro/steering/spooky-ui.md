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
- Coroner's document = autopsy report, with the typed report text in font-mono.

## Colours and fonts
- Use only the grave-* colours and font-spooky / font-body / font-mono from tailwind.config.ts. Do not add new hex colours inline.
- Text on dark backgrounds: grave-fog, grave-moon, grave-ghost, grave-gold or grave-glow.
- grave-accent, grave-blood, grave-moss and grave-stone fail WCAG AA as small text on grave-bg (grave-accent is about 3.9:1, grave-blood about 2.1:1). Use them for borders, fills and icons only.
- IM Fell English is decorative: keep body text at least 16px.
- Fog, moon and stars stay subtle and must never cover text or buttons.

## Accessibility (never remove)
- Every animation is turned off under prefers-reduced-motion.
- Everything works with the keyboard. Tombstones and ghosts are focusable buttons whose aria-label says what they are, e.g. "Grave: Product Designer at Phantom Analytics, rejected 3 Nov 2026".
- Sound effects are off by default.