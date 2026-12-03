export interface TourStep { anchor: string; title: string; text: string }

export const TOUR_STEPS: TourStep[] = [
  { anchor: "title", title: "Good evening", text: "I am Dr. Cornelius Grimsby, coroner of this graveyard. Every rejected application is buried here, and every one has something to teach. Allow me to show you around." },
  { anchor: "departed", title: "The departed", text: "Each stone marks a dead application. Its shape tells how far it got: a plain stone for Applied, a cross for the recruiter screen, an obelisk for the technical interview, a monument for the final round." },
  { anchor: "unexamined", title: "Awaiting examination", text: "Eyes watch from the dark while a grave waits for me. Open it and request an autopsy: I name the cause of death, and three concrete steps to avoid it next time." },
  { anchor: "ready", title: "A hand from the earth", text: "When the cooldown ends, a hand claws out of the grave. Resurrect it to apply again, carrying my prevention plan as a checklist." },
  { anchor: "ghosts", title: "The wandering", text: "Applications silent too long wander as ghosts. I can draft a polite follow-up for the recruiter, with nothing spooky in it." },
  { anchor: "premonition", title: "A premonition", text: "A crystal ball means you have died at this stage before. Open it, and I will remind you what the autopsies of those who fell there taught us." },
  { anchor: "timewalk", title: "Walk through time", text: "Press this to watch your whole job hunt replay, night by night: graves appear, ghosts gather, the moon reddens in the bad months." },
  { anchor: "dashboard", title: "My ledger", text: "In my dashboard I read every autopsy together and name the pattern that keeps killing your applications. Your year in the grave becomes a card to share. Good hunting." },
];

export function nextAvailableStep(
  steps: TourStep[],
  from: number,
  direction: 1 | -1,
  isPresent: (anchor: string) => boolean
): number | null {
  for (let i = from + direction; i >= 0 && i < steps.length; i += direction) {
    if (isPresent(steps[i].anchor)) return i;
  }
  return null;
}
