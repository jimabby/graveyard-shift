import type { Application, AutopsyReport } from "./types";
import { computeResurrectionDate, getLocalDateString } from "./types";

const now = new Date();
const daysAgo = (n: number) => {
  const d = new Date(now);
  d.setDate(d.getDate() - n);
  return getLocalDateString(d);
};
const monthsAgo = (n: number) => {
  const d = new Date(now);
  d.setMonth(d.getMonth() - n);
  return getLocalDateString(d);
};

const sampleAutopsy = (
  cause: string,
  wound: string,
  factors: string[],
  lessons: string[],
  plan: string[],
  epitaph: string
): AutopsyReport => ({
  causeOfDeath: cause,
  fatalWound: wound,
  contributingFactors: factors,
  lessons,
  preventionPlan: plan,
  epitaph,
});

export const SAMPLE_APPLICATIONS: Omit<Application, "id">[] = [
  // ── Rejected at Applied ──────────────────────────────────────────
  {
    company: "Cryptex Ventures",
    role: "Senior Backend Engineer",
    dateApplied: monthsAgo(8),
    stage: "Applied",
    status: "Rejected",
    notes: "Applied through a job board. Auto-rejection within 24 hours.",
    rejectionEmail:
      "Thank you for your interest in Cryptex Ventures. After careful review, we have decided to pursue other candidates whose experience more closely aligns with our current needs.",
    dateOfDeath: monthsAgo(8),
    stageOfDeath: "Applied",
    autopsy: sampleAutopsy(
      "Application was rejected by automated screening before human eyes beheld it.",
      "Resume keywords did not match the ATS criteria for this role.",
      [
        "Missing explicit mention of required technologies (Rust, gRPC)",
        "Resume format was not ATS-friendly",
      ],
      [
        "Tailor each resume to the specific job description",
        "Research the tech stack before applying",
      ],
      [
        "Rewrite resume with exact keywords from the job posting",
        "Add a skills section prominently featuring required technologies",
        "Run resume through an ATS checker before submitting",
      ],
      "Here lies one who spoke to the machine, not the human."
    ),
    cooldownMonths: 6,
    resurrectionDate: computeResurrectionDate(monthsAgo(8), 6),
    lastUpdated: monthsAgo(8),
  },

  // ── Rejected at Recruiter screen ─────────────────────────────────
  {
    company: "Phantom Analytics",
    role: "Data Scientist",
    dateApplied: daysAgo(50),
    stage: "Recruiter screen",
    status: "Rejected",
    notes:
      "Good call with recruiter. She seemed excited about my background but then went silent. Eventually sent a form rejection.",
    rejectionEmail:
      "Hi, we appreciate the time you took to speak with us. Unfortunately, we've decided to move forward with candidates whose experience more closely matches our current priorities. We wish you the best.",
    dateOfDeath: daysAgo(24),
    stageOfDeath: "Recruiter screen",
    autopsy: sampleAutopsy(
      "Candidate was eliminated after the recruiter screen due to a compensation misalignment discovered late.",
      "Expected salary exceeded the approved band by 40%.",
      [
        "Salary expectations were not discussed until after the recruiter call",
        "Recruiter was not empowered to negotiate",
      ],
      [
        "Ask about compensation range in the first message",
        "Research salary bands on public salary-sharing sites before applying",
      ],
      [
        "Research the company's typical compensation range before every application",
        "Mention salary flexibility early: 'I'm open to discussing the full package'",
        "Prepare a walk-me-through-your-background story that leads naturally to your value",
      ],
      "Felled by a number neither party dared speak first."
    ),
    cooldownMonths: 6,
    resurrectionDate: computeResurrectionDate(daysAgo(24), 6),
    lastUpdated: daysAgo(24),
  },

  // ── Rejected at Technical interview ──────────────────────────────
  {
    company: "Wraithware Corp",
    role: "Staff Software Engineer",
    dateApplied: daysAgo(40),
    stage: "Technical interview",
    status: "Rejected",
    notes:
      "Two coding rounds. Bombed the second one — a graph problem I blanked on. Feedback said 'struggled with algorithmic complexity'.",
    rejectionEmail:
      "Thank you for the time you invested in our interview process. After reviewing feedback from the team, we have decided not to continue with your candidacy at this time. We were impressed with your system design but had concerns about algorithmic problem solving.",
    dateOfDeath: daysAgo(9),
    stageOfDeath: "Technical interview",
    autopsy: sampleAutopsy(
      "Candidate expired mid-algorithm when confronted with a weighted graph traversal of unusual disposition.",
      "Inability to recall Dijkstra's algorithm under pressure caused a catastrophic reasoning failure.",
      [
        "Insufficient practice with graph problems specifically",
        "Visible panic when stuck, which amplified the error",
        "Did not think aloud, leaving interviewer with nothing to evaluate",
      ],
      [
        "Solving problems aloud is itself a skill worth practicing",
        "30 minutes a day on graph problems for two weeks changes outcomes",
      ],
      [
        "Complete 20 graph practice problems (BFS, DFS, Dijkstra, union-find)",
        "Practice thinking aloud with a mock interview partner or rubber duck",
        "Build a panic protocol: write down what you know about the problem first",
      ],
      "Gone quiet before the graph could be traversed."
    ),
    cooldownMonths: 6,
    resurrectionDate: computeResurrectionDate(daysAgo(9), 6),
    lastUpdated: daysAgo(9),
  },

  // ── Rejected at Final round ───────────────────────────────────────
  {
    company: "Spectre Systems",
    role: "Engineering Manager",
    dateApplied: daysAgo(220),
    stage: "Final round",
    status: "Rejected",
    notes:
      "Five rounds including a presentation to the VP of Engineering. Final feedback: 'culture fit concerns' — which likely means the presentation felt too academic.",
    rejectionEmail:
      "We want to sincerely thank you for the significant time and effort you put into our interview process. This was a genuinely difficult decision. While the team was impressed by your technical depth, we ultimately decided on a candidate whose leadership style more closely aligned with our current team dynamics.",
    // 190 days, not "6 months ago": six months is never more than 184 days, so
    // this grave is ready to rise on every date (monthsAgo(6) on 31 December
    // lands on "31 June", which rolls to 1 July and misses by a day)
    dateOfDeath: daysAgo(190),
    stageOfDeath: "Final round",
    autopsy: sampleAutopsy(
      "Candidate perished at the final threshold, undone by a presentation that educated when it should have inspired.",
      "Executive presentation was information-dense but lacked narrative arc and emotional resonance.",
      [
        "Presentation optimized for thoroughness rather than persuasion",
        "No concrete stories connecting past wins to this specific role",
        "Audience's business pressures were not mirrored back to them",
      ],
      [
        "Executives buy vision and conviction, not slide decks",
        "Every talk needs a hero (the team you'll build) and a villain (the problem they'll slay)",
      ],
      [
        "Rewrite the presentation opening as a one-minute story, not an overview slide",
        "Research the VP's known priorities and explicitly address them in the narrative",
        "End with a 90-day plan that shows you've already started thinking like an owner",
      ],
      "So close to the gates — lost to the story untold."
    ),
    cooldownMonths: 6,
    resurrectionDate: computeResurrectionDate(daysAgo(190), 6),
    lastUpdated: daysAgo(190),
  },

  // ── Ghosted (Active, old) ─────────────────────────────────────────
  {
    company: "Banshee Digital",
    role: "Product Manager",
    dateApplied: daysAgo(45),
    stage: "Recruiter screen",
    status: "Ghosted",
    notes:
      "Recruiter was enthusiastic. Said she would get back to me in a week. Forty days of silence, so I buried it.",
    rejectionEmail: "",
    dateOfDeath: daysAgo(4),
    stageOfDeath: "Recruiter screen",
    // No autopsy yet: eyes watch from the dark until the coroner examines it
    cooldownMonths: 6,
    resurrectionDate: computeResurrectionDate(daysAgo(4), 6),
    lastUpdated: daysAgo(4),
  },

  // ── Active, wandering ghost ───────────────────────────────────────
  {
    company: "Revenant Technologies",
    role: "Frontend Engineer",
    dateApplied: daysAgo(70),
    stage: "Technical interview",
    status: "Active",
    notes:
      "Technical screen went well. They said next steps would be shared within 2 weeks. Nine weeks later, nothing.",
    rejectionEmail: "",
    cooldownMonths: 6,
    lastUpdated: daysAgo(64),
  },

  // ── Active, recent ────────────────────────────────────────────────
  {
    company: "Nightshade Labs",
    role: "DevOps Engineer",
    dateApplied: daysAgo(5),
    stage: "Applied",
    status: "Active",
    notes: "Applied through their careers page. Good job description match.",
    rejectionEmail: "",
    cooldownMonths: 6,
    lastUpdated: daysAgo(5),
  },

  // ── Offer ─────────────────────────────────────────────────────────
  {
    company: "Elysium Cloud",
    role: "Principal Engineer",
    dateApplied: monthsAgo(2),
    stage: "Final round",
    status: "Offer",
    notes:
      "Four rounds, all went very well. Offer received! Negotiated up 15%. Starting soon.",
    rejectionEmail: "",
    cooldownMonths: 6,
    lastUpdated: daysAgo(2),
  },
];

// ── The risen pair: a grave that rose once, and the application it raised ──
export const SAMPLE_RISEN_GRAVE: Omit<Application, "id"> = {
  company: "Catacomb Cloudworks",
  role: "Site Reliability Engineer",
  dateApplied: daysAgo(280),
  stage: "Technical interview",
  status: "Rejected",
  notes:
    "Live debugging round on a broken service. Found the bug, ran out of time explaining the fix.",
  rejectionEmail: "",
  dateOfDeath: daysAgo(250),
  stageOfDeath: "Technical interview",
  autopsy: sampleAutopsy(
    "The candidate found the fault in the failing service, then ran out of clock before the panel could hear how it was mended.",
    "The fix was explained after the bug was found, not while it was being hunted, so the panel saw a result and none of the reasoning.",
    [
      "No running commentary during the live debugging, which left the panel guessing",
      "The write-up of the fix was saved for the final minutes",
    ],
    [
      "A correct fix that nobody can follow earns less credit than it deserves",
      "Narrating a hunt as it happens is a skill, and skills can be rehearsed",
    ],
    [
      "Run three timed mock debugging sessions on a broken service, 45 minutes each",
      "Practise saying each hypothesis aloud before testing it, then record one session and listen back",
      "Reserve the last five minutes of every session for a two-sentence summary of cause and fix",
    ],
    "Found the bug. Lost the clock. The panel never knew."
  ),
  cooldownMonths: 6,
  resurrectionDate: computeResurrectionDate(daysAgo(250), 6),
  lastUpdated: daysAgo(250),
};

export function sampleRisenChild(graveId: number): Omit<Application, "id"> {
  const plan = [...SAMPLE_RISEN_GRAVE.autopsy!.preventionPlan];
  return {
    company: SAMPLE_RISEN_GRAVE.company,
    role: SAMPLE_RISEN_GRAVE.role,
    dateApplied: daysAgo(20),
    stage: "Recruiter screen",
    status: "Active",
    notes: "Reapplied after working through the coroner's plan.",
    rejectionEmail: "",
    cooldownMonths: 6,
    lastUpdated: daysAgo(6),
    parentGraveId: graveId,
    preventionPlan: plan,
    preventionPlanChecklist: plan.map((_, i) => i < 2),
  };
}
