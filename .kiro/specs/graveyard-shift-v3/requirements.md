# Requirements Document

## Introduction

Graveyard Shift v3 is the set of features added after v2 to the local-first job-application tracker. All of them are already implemented and tested. This document describes the behaviour of the existing code, and each requirement names the real file and function that carries it out. No code changes are in scope.

The features are: risen graves (each grave rises once, shows an open pit, and its new application carries the prevention plan as a checklist); the coroner's verdict across autopsies; shareable PNG images; walking through time; Graveyard Wrapped; the coroner's voice and carved epitaphs; dawn for an offer; resurrection reminders as an .ics file; and a set of hardening measures.

## Glossary

- **Application**: A record in IndexedDB, typed `Application` in `lib/types.ts`.
- **Grave**: An Application whose `status` is `Rejected` or `Ghosted` (`isGrave`).
- **Risen_Grave**: A Grave named as `parentGraveId` by another Application. `risenGraveIds` returns the set of their ids.
- **Risen_Application**: An Application whose `parentGraveId` is set, created by `buildResurrectedApplication`.
- **Prevention_Plan**: The `preventionPlan` string array of an `AutopsyReport`, copied onto a Risen_Application as `preventionPlan`.
- **Plan_Checklist**: The `preventionPlanChecklist` boolean array of a Risen_Application, one tick per Prevention_Plan step.
- **Today**: The user's local calendar day as a `YYYY-MM-DD` string (`getLocalDateString`).
- **Graveyard_Scene**: The `GraveyardScene` component in `components/graveyard/GraveyardScene.tsx`.
- **Tombstone**: The `Tombstone` component in `components/graveyard/Tombstone.tsx`.
- **Open_Grave**: The `OpenGrave` SVG in `Tombstone.tsx`: an empty pit with earth thrown up on both sides.
- **Autopsy_Modal**: The `AutopsyModal` component in `components/modals/AutopsyModal.tsx`.
- **Resurrection_Panel**: The `ResurrectionPanel` function inside `AutopsyModal.tsx`.
- **Plan_Checklist_View**: The `PlanChecklist` function inside `AutopsyModal.tsx`.
- **Dashboard**: The `Dashboard` component in `components/dashboard/Dashboard.tsx`.
- **Verdict_Panel**: The `VerdictPanel` function inside `Dashboard.tsx`.
- **Year_Panel**: The `YearPanel` function inside `Dashboard.tsx`.
- **Reminders_Panel**: The `RemindersPanel` function inside `Dashboard.tsx`.
- **Verdict_Route**: `POST /api/verdict`, in `app/api/verdict/route.ts`.
- **Autopsy_Route**: `POST /api/autopsy`, in `app/api/autopsy/route.ts`.
- **Follow_Up_Route**: `POST /api/follow-up`, in `app/api/follow-up/route.ts`.
- **Parse_Rejection_Route**: `POST /api/parse-rejection`, in `app/api/parse-rejection/route.ts`.
- **Verdict**: A `CoronerVerdict` (`pattern`, `verdict`, `advice`), validated by `validateVerdict` in `lib/autopsy.ts`.
- **Saved_Verdict**: A `SavedVerdict` stored as `settings.verdict`: a Verdict plus `basedOn` (the number of autopsies read) and `at` (an ISO datetime).
- **Verdict_Case**: A `VerdictCase`: the company, role, stage and findings of one examined Grave.
- **Examined_Grave**: A Grave that has an `autopsy`.
- **Share_Card_Module**: `lib/shareCard.ts`.
- **Tombstone_Card**: The 1200 × 630 PNG made by `drawTombstoneCard`.
- **Year_Card**: The 1080 × 1350 PNG made by `drawYearCard`.
- **Year_Summary**: A `YearInTheGrave` object returned by `computeYearInTheGrave`.
- **Time_Walk**: The `TimeWalk` component in `GraveyardScene.tsx`.
- **Past_Day**: The `pastDay` state of the Graveyard_Scene: a `YYYY-MM-DD` string while a walk is shown, otherwise `null`.
- **Sky**: The `MoonAndSky` component in `components/graveyard/MoonAndSky.tsx`.
- **Dawn**: The `Dawn` function inside `MoonAndSky.tsx`: warm light and a rising sun.
- **Speech_Module**: `lib/speech.ts`.
- **Carved_Text**: The `CarvedText` component in `components/ui/CarvedText.tsx`.
- **Reduced_Motion**: The value of `useReducedMotion` in `lib/useReducedMotion.ts`: true when the system asks for reduced motion, and true before the browser has answered (the server snapshot).
- **Sound_Module**: `lib/sound.ts`, which synthesises every sound with Web Audio.
- **Calendar_Module**: `lib/calendar.ts`.
- **Reminder_File**: An iCalendar (.ics) text produced by `buildResurrectionCalendar`.
- **Rate_Limiter**: The `createRateLimiter` function and the `serverKeyLimiter` instance in `lib/rateLimit.ts`.
- **Server_Key**: The API key the server reads from its environment, as opposed to a key the user saved under ⚙ Settings.
- **Home_Page**: `app/page.tsx`.
- **Sample_Data**: `SAMPLE_APPLICATIONS` in `lib/sampleData.ts`.
- **Test_Suite**: `__tests__/properties.test.ts`.

---

## Requirements

### Requirement 1: Each Grave Rises Once

**User Story:** As a job seeker, I want a grave to rise only once, so that I never end up with two live applications from the same death.

#### Acceptance Criteria

1. THE `risenGraveIds` function SHALL return the set of every numeric `parentGraveId` found among the given Applications.
2. WHEN `canResurrect` receives a Grave, THE `canResurrect` function SHALL return true only if `isReadyToResurrect` is true for the Grave and the Grave's `id` is not in the given set of Risen_Grave ids.
3. WHEN `computeDashboardStats` counts graves, THE `computeDashboardStats` function SHALL set `risen` to the number of Graves that are Risen_Graves and `readyToResurrect` to the number of Graves for which `canResurrect` is true.
4. WHEN `handleResurrect` in the Home_Page runs, THE Home_Page SHALL count the Applications whose `parentGraveId` equals the Grave's `id` and SHALL add a new Application only if that count is zero.
5. WHEN `handleResurrect` adds a Risen_Application, THE Home_Page SHALL play the resurrection sound.
6. WHEN the Autopsy_Modal shows a Grave that has a Risen_Application, THE Resurrection_Panel SHALL show "☽ Risen — the grave stands empty" with the date reapplied and the current status of the Risen_Application, and SHALL NOT show the Resurrect button.
7. WHERE the Autopsy_Modal receives `onOpenApplication`, THE Resurrection_Panel of a Risen_Grave SHALL offer a "Visit the living →" button that opens the Risen_Application.

---

### Requirement 2: An Open Grave Marks a Risen Grave

**User Story:** As a job seeker, I want a risen grave to look open and empty, so that I can see at a glance which graves have already risen.

#### Acceptance Criteria

1. WHEN the Graveyard_Scene renders, THE Graveyard_Scene SHALL pass `risen` as true to the Tombstone of each Grave whose id is in `risenGraveIds` of the applications shown.
2. WHILE a Tombstone is risen, THE Tombstone SHALL draw the Open_Grave in place of the grave plot and SHALL show the label "☽ Risen".
3. WHILE a Tombstone is risen, THE Tombstone SHALL omit the rising mist, the rising hand, the "✦ Rise ✦" label and the ready-to-resurrect glow.
4. WHEN `tombstoneAriaLabel` receives `risen` as true, THE `tombstoneAriaLabel` function SHALL include ", risen again as a new application" in the label.
5. THE Open_Grave SHALL be hidden from assistive technology with `aria-hidden="true"`.

---

### Requirement 3: A Risen Application Starts Again with the Coroner's Plan

**User Story:** As a job seeker, I want the new application to start from the beginning and carry the coroner's prevention plan as a checklist, so that I act on the lessons of the first death.

#### Acceptance Criteria

1. WHEN `buildResurrectedApplication` receives a Grave and a checklist, THE `buildResurrectedApplication` function SHALL return an Application with `status` "Active", `stage` "Applied", `dateApplied` equal to Today, `parentGraveId` equal to the Grave's `id`, and `preventionPlanChecklist` equal to the checklist.
2. THE `buildResurrectedApplication` function SHALL copy `company`, `role` and `cooldownMonths` from the Grave and SHALL leave `notes` and `rejectionEmail` empty.
3. WHERE the Grave has an autopsy, THE `buildResurrectedApplication` function SHALL set `preventionPlan` to a new array holding the same steps as `autopsy.preventionPlan`, so that the plan survives deletion of the Grave.
4. WHEN `planProgress` receives an Application whose plan and checklist are both empty or absent, THE `planProgress` function SHALL return null.
5. WHEN `planProgress` receives any other Application, THE `planProgress` function SHALL return a total equal to the length of `preventionPlan` (or, when that is absent, the length of `preventionPlanChecklist`) and a done count equal to the ticked entries among the first total entries of `preventionPlanChecklist`.
6. WHILE the Autopsy_Modal shows a Risen_Application that is not a Grave and has at least one plan step, THE Plan_Checklist_View SHALL list each step as a checkbox, SHALL show "{done} of {total} done", and SHALL call `onSavePlanChecklist` with the new array on each toggle.
7. WHEN a Risen_Application has no `preventionPlan`, THE Autopsy_Modal SHALL take the plan from the parent Grave's `autopsy.preventionPlan`.
8. WHEN `handleSavePlanChecklist` in the Home_Page receives a checklist, THE Home_Page SHALL save it as `preventionPlanChecklist` on the Application.
9. WHERE a Risen_Application's parent Grave still exists and has a `dateOfDeath`, THE Plan_Checklist_View SHALL show that date and a "Visit the old grave" button.
10. WHEN the Graveyard_Scene lists a Risen_Application, THE Graveyard_Scene SHALL show "☽ Risen" with "done/total" when `planProgress` is not null, and SHALL include the progress in the row's `aria-label`.
11. WHEN `importData` receives a record with a `preventionPlan` of non-strings, THE `importData` function SHALL keep the record and omit `preventionPlan`.

---

### Requirement 4: The Verdict Request

**User Story:** As a job seeker, I want the coroner to read all my autopsies together, so that I learn which pattern keeps killing my applications.

#### Acceptance Criteria

1. THE `buildVerdictCases` function SHALL return one Verdict_Case for each Examined_Grave, ordered by `dateOfDeath` with the most recent first, limited to `MAX_VERDICT_CASES` (20).
2. THE `buildVerdictCases` function SHALL set each Verdict_Case's `stage` to `stageOfDeath`, or to `stage` when `stageOfDeath` is absent.
3. WHEN `sanitiseVerdictCases` receives a value that is not an array, THE `sanitiseVerdictCases` function SHALL return an empty array.
4. WHEN `sanitiseVerdictCases` receives an array, THE `sanitiseVerdictCases` function SHALL read at most `MAX_VERDICT_CASES` items, SHALL cap `company`, `role` and `stage` at `MAX_SHORT_TEXT`, SHALL cap `causeOfDeath`, `fatalWound` and each contributing factor at `MAX_FINDING_TEXT` (500), and SHALL keep at most 3 non-empty contributing factors.
5. WHEN `sanitiseVerdictCases` receives an item that is not an object or has neither a `causeOfDeath` nor a `fatalWound` after capping, THE `sanitiseVerdictCases` function SHALL drop that item.
6. THE `sanitiseVerdictCases` function SHALL NOT throw for any input.
7. WHEN the Verdict_Route receives a request, THE Verdict_Route SHALL call `resolveAiTarget`, and IF it returns null, THEN THE Verdict_Route SHALL return `missingKeyResponse()`.
8. WHEN the Verdict_Route has resolved a target, THE Verdict_Route SHALL call `limitServerKey` before it reads the cases.
9. IF the sanitised cases number fewer than `MIN_VERDICT_CASES` (2), THEN THE Verdict_Route SHALL throw a CoronerError with status 400 that says how many autopsies are needed.
10. THE Verdict_Route SHALL call `callAi` with the tool `coroner_verdict`, whose schema is `VERDICT_SCHEMA`, and with `maxTokens` 8000.
11. THE Verdict_Route SHALL read the answer from the tool result, or from `parseModelJson` when the model answered with text.
12. IF the answer fails `validateVerdict`, THEN THE Verdict_Route SHALL throw a CoronerError that says the coroner could not reach a verdict.
13. WHEN the answer passes `validateVerdict`, THE Verdict_Route SHALL return JSON holding `pattern` cut to at most 120 characters, `verdict`, and `advice`.
14. THE Verdict_Route SHALL return every failure through `coronerErrorResponse(err, "Verdict")`.
15. THE `validateVerdict` function SHALL return true only for an object with a non-empty string `pattern`, a non-empty string `verdict`, and an `advice` array of exactly 3 non-empty strings, and SHALL NOT throw for any input.
16. THE `VERDICT_SCHEMA` SHALL require `pattern` (at most 80 characters), `verdict` and `advice` (exactly 3 strings).

---

### Requirement 5: The Verdict Panel and Saved Verdict

**User Story:** As a job seeker, I want the verdict shown on the dashboard and kept between visits, so that I can reread it without spending another AI request.

#### Acceptance Criteria

1. WHILE the number of Verdict_Cases is below `MIN_VERDICT_CASES` and no Saved_Verdict exists, THE Verdict_Panel SHALL explain that at least 2 autopsies are needed and SHALL NOT show the ask button.
2. WHILE the number of Verdict_Cases is at least `MIN_VERDICT_CASES` and no Saved_Verdict exists, THE Verdict_Panel SHALL show an "⚖ Ask for the verdict" button.
3. WHEN the user asks for a verdict, THE Home_Page SHALL post `buildVerdictCases(applications)` and the result of `aiCredentials()` to `/api/verdict`.
4. WHEN `/api/verdict` answers and the answer passes `validateVerdict`, THE Home_Page SHALL save it through `handleUpdateSettings` as `settings.verdict`, with `basedOn` equal to the number of cases sent and `at` equal to the current ISO datetime.
5. IF `/api/verdict` answers with an error or with a value that fails `validateVerdict`, THEN THE Home_Page SHALL throw an Error with a message, and THE Verdict_Panel SHALL show that message.
6. WHILE a request for a verdict is running, THE Verdict_Panel SHALL disable the ask button and SHALL show the Flatline trace.
7. WHILE a Saved_Verdict exists, THE Verdict_Panel SHALL show its `pattern`, `verdict`, three `advice` steps, the number of cases in `basedOn`, and its date.
8. WHILE a Saved_Verdict's `basedOn` differs from the current number of Verdict_Cases, THE Verdict_Panel SHALL state the current number of autopsies on file and SHALL label the ask button "⚖ Reconsider the verdict".
9. WHERE the browser can speak (`canSpeak`), THE Verdict_Panel SHALL offer a "🗣 Hear the verdict" button that reads `verdictScript` aloud and toggles to "■ Stop reading".

---

### Requirement 6: Shareable Images

**User Story:** As a job seeker, I want to save a grave or my year as an image, so that I can share it without uploading my data.

#### Acceptance Criteria

1. WHEN `wrapText` receives text, a width, a measuring function and `maxLines`, THE `wrapText` function SHALL split the text into lines whose measured width does not exceed the width, except that a single word wider than the width SHALL occupy its own line.
2. WHEN the wrapped text needs more lines than `maxLines`, THE `wrapText` function SHALL return exactly `maxLines` lines and SHALL end the last line with "…".
3. WHEN `maxLines` is below 1, THE `wrapText` function SHALL return an empty array.
4. THE `tombstoneFileName` function SHALL return "tombstone-" followed by the company name in lower case with each run of characters outside a–z and 0–9 replaced by a single "-", edge dashes removed, cut to 40 characters, and ".png"; a company with no such characters SHALL give "grave".
5. WHEN `drawTombstoneCard` receives an Application, THE `drawTombstoneCard` function SHALL draw a 1200 × 630 canvas showing the status line, company, role, dates, stage of death, and the epitaph.
6. WHEN the Application has no autopsy epitaph, THE `drawTombstoneCard` function SHALL write "Awaiting the coroner's examination" in place of the epitaph.
7. IF the canvas cannot provide a 2D context, THEN THE `drawTombstoneCard` function SHALL throw an Error.
8. WHEN `drawYearCard` receives a Year_Summary, THE `drawYearCard` function SHALL draw a 1080 × 1350 canvas showing four counts (applications sent, laid to rest, rose again, offers won).
9. WHILE vertical space remains, THE `drawYearCard` function SHALL add, in this order, the deadliest stage, the longest silence, the verdict pattern (when given), and the most common fatal wound.
10. THE `drawYearCard` function SHALL draw the moon blood red WHEN `year.deaths` is at least 3.
11. WHEN the Autopsy_Modal shows a Grave, THE Autopsy_Modal SHALL offer a "🖼 Save as image" button that draws the Tombstone_Card and saves it under `tombstoneFileName`.
12. THE Share_Card_Module SHALL draw every image in the browser and SHALL NOT fetch or upload any image.

---

### Requirement 7: Walk Through Time

**User Story:** As a job seeker, I want to replay my job hunt day by day, so that I can see how the graveyard grew.

#### Acceptance Criteria

1. THE `addDays` function SHALL return the `YYYY-MM-DD` date that is the given number of days after the given date (before it when negative), computed on the local calendar.
2. THE `daysBetween` function SHALL return the whole number of calendar days from one date to another, whatever daylight saving does in between.
3. THE `endOfDay` function SHALL return the timestamp of 23:59:59.999 local time on the given date.
4. WHEN `graveyardAt` receives Applications and a date, THE `graveyardAt` function SHALL omit each Application whose `dateApplied` is after the date.
5. WHEN `graveyardAt` receives a Grave whose `dateOfDeath` is after the date, or is absent, THE `graveyardAt` function SHALL return it as an Active Application with `lastUpdated` equal to its `dateApplied` and with `dateOfDeath`, `stageOfDeath` and `resurrectionDate` removed.
6. WHEN `graveyardAt` receives an Offer or Active Application whose `lastUpdated` is after the end of the date, THE `graveyardAt` function SHALL return it as an Active Application silent since its `dateApplied`.
7. THE `graveyardAt` function SHALL keep autopsies unchanged.
8. WHEN `Past_Day` is set, THE Graveyard_Scene SHALL compute its graves, ghosts, omens, risen graves and stats bar from `graveyardAt(applications, Past_Day)`, judging ghosts by `endOfDay(Past_Day)`.
9. WHEN the user clicks a Tombstone or ghost while `Past_Day` is set, THE Graveyard_Scene SHALL hand the current record of that Application, not the past copy, to the click handler.
10. WHILE the oldest `dateApplied` is at least one day before Today, THE Time_Walk SHALL offer a "⏳ Walk through time" button; otherwise THE Time_Walk SHALL render nothing.
11. WHEN the user starts the walk, THE Time_Walk SHALL set `Past_Day` to the oldest `dateApplied` and start playing.
12. WHILE the walk is playing, THE Time_Walk SHALL advance `Past_Day` every 110 ms by `max(1, ceil(span / 90))` days, SHALL stop at Today, and SHALL stop playing on arrival.
13. WHILE a walk is shown, THE Time_Walk SHALL offer a Play/Pause button, a range input labelled "Day to show the graveyard on" whose `aria-valuetext` is the formatted date, and a "Return to tonight" button that sets `Past_Day` to null.
14. WHILE `Past_Day` is set, THE Sky SHALL show a sepia layer at full opacity, and WHILE `Past_Day` is null THE Sky SHALL show it at zero opacity.
15. THE Graveyard_Scene SHALL base its lightning, wail and dawn counters on the real application data and not on the shown past, so that walking through time makes no sound or flash.

---

### Requirement 8: Graveyard Wrapped

**User Story:** As a job seeker, I want a year-in-review summary and a card, so that I can see and share how the year went.

#### Acceptance Criteria

1. WHEN `computeYearInTheGrave` receives Applications and a year, THE `computeYearInTheGrave` function SHALL set `applied` to the number of Applications whose `dateApplied` falls in that year.
2. THE `computeYearInTheGrave` function SHALL set `deaths`, `rejected`, `ghosted` and `examined` from the Graves whose `dateOfDeath` falls in that year.
3. THE `computeYearInTheGrave` function SHALL set `risen` to the number of Applications with a `parentGraveId` whose `dateApplied` falls in that year.
4. THE `computeYearInTheGrave` function SHALL set `offers` to the number of Offer Applications whose `lastUpdated`, converted to a local date, falls in that year.
5. THE `computeYearInTheGrave` function SHALL set `deadliestStage` to the stage of death (or `stage`) with the most deaths in the year, with its count, and to null when there are no deaths.
6. THE `computeYearInTheGrave` function SHALL set `topWound` to the most common `fatalWound` among that year's autopsies, with its count, a tie going to the most recent death, and to null when there are none.
7. THE `computeYearInTheGrave` function SHALL set `longestSilence` to the Active Application with the most whole days since `lastUpdated` (at least 1), and to null when none qualifies.
8. THE `computeYearInTheGrave` function SHALL set `epitaph` to the epitaph of the year's most recent death that has one, and to null otherwise.
9. IF an Application has no `dateOfDeath`, THEN THE `computeYearInTheGrave` function SHALL NOT count it as a death.
10. WHILE both `applied` and `deaths` are 0 for the current year, THE Year_Panel SHALL render nothing.
11. WHEN the Year_Panel renders, THE Year_Panel SHALL show the counts for the current year and the deadliest stage using `STAGE_PHRASE`.
12. WHEN the user presses "Make my {year} card", THE Year_Panel SHALL call `drawYearCard` with the Year_Summary and the Saved_Verdict's `pattern` when one exists, show the image, and offer a "🖼 Save image" button that saves it as `graveyard-shift-{year}.png`.
13. IF `drawYearCard` fails, THEN THE Year_Panel SHALL show the error message in an element with `role="alert"`.
14. WHEN the Year_Panel replaces or discards a card, THE Year_Panel SHALL revoke the previous object URL.

---

### Requirement 9: The Coroner's Voice

**User Story:** As a job seeker, I want the coroner to read a report aloud on request, so that I can hear the autopsy without anything leaving my browser.

#### Acceptance Criteria

1. WHEN `autopsyScript` receives a subject and a report, THE `autopsyScript` function SHALL return lines for the introduction, "Missing, presumed dead." (Ghosted) or "Deceased." (otherwise), the cause of death, the fatal wound, and the prevention plan steps numbered in order.
2. WHERE the report has contributing factors or lessons, THE `autopsyScript` function SHALL include a line for each list.
3. WHERE the report's epitaph is not blank, THE `autopsyScript` function SHALL end with a line that reads the epitaph.
4. WHEN `verdictScript` receives a Verdict and a case count, THE `verdictScript` function SHALL return lines for the case count, the pattern, the verdict, "To break the pattern.", and the three advice steps.
5. THE script functions SHALL end each spoken sentence with punctuation, adding a full stop where the text has none.
6. WHEN `pickCoronerVoice` receives a list of voices, THE `pickCoronerVoice` function SHALL prefer, in order: a British English voice with a low-sounding name, any English voice with such a name, any British English voice, any English voice, and SHALL return null when no English voice exists.
7. WHEN `speakLines` is called, THE `speakLines` function SHALL cancel speech in progress, speak each line at rate 0.86 and pitch 0.55, and call `onEnd` once, when the last line ends or when reading is stopped or fails.
8. IF the browser cannot speak or the list of lines is empty, THEN THE `speakLines` function SHALL call `onEnd` at once and speak nothing.
9. WHERE `canSpeak` is false, THE Autopsy_Modal and THE Verdict_Panel SHALL NOT show their "🗣 Hear" buttons.
10. WHEN the Autopsy_Modal closes or the Verdict_Panel unmounts, THE component SHALL stop any reading it started.
11. THE Speech_Module SHALL send nothing over the network.

---

### Requirement 10: Carved Epitaphs

**User Story:** As a job seeker, I want a new epitaph carved into its stone letter by letter, so that a fresh autopsy feels like an event.

#### Acceptance Criteria

1. WHEN a Tombstone that is already standing receives an epitaph that differs from the one it had when it first appeared, THE Tombstone SHALL render the epitaph with Carved_Text, keyed on the epitaph text.
2. WHEN a Tombstone first appears with an epitaph, THE Tombstone SHALL show that epitaph at once, uncarved.
3. WHILE Carved_Text is carving, THE Carved_Text SHALL reveal one letter every 70 ms, shown in `text-grave-gold` with a glow while under the chisel.
4. WHILE Carved_Text is carving, THE Carved_Text SHALL reserve the space of the whole text and SHALL give screen readers the whole text at once.
5. WHILE `paused` is true (a dialog covers the scene), THE Carved_Text SHALL carve no further letters.
6. WHILE Reduced_Motion is true, THE Carved_Text SHALL show the whole text at once.
7. WHEN Carved_Text reveals every third letter that is not a space, THE Carved_Text SHALL call `playChisel`.
8. THE `playChisel` function SHALL do nothing when Web Audio is unavailable or sound is off.
9. THE `useReducedMotion` hook SHALL follow the `(prefers-reduced-motion: reduce)` media query as it changes and SHALL return true on the server.

---

### Requirement 11: Dawn for an Offer

**User Story:** As a job seeker, I want the scene to break into dawn when an application becomes an offer, so that good news feels as strong as bad news.

#### Acceptance Criteria

1. WHEN the number of Offer Applications in the real data rises, and the number of Graves has not changed since the last count seen, THE Graveyard_Scene SHALL increase its dawn counter by one.
2. WHEN the number of Offer Applications and the number of Graves both rise in the same update, THE Graveyard_Scene SHALL NOT increase the dawn counter.
3. WHEN the Graveyard_Scene first loads its Applications, THE Graveyard_Scene SHALL record the counts without increasing any counter.
4. WHEN the dawn counter becomes greater than zero, THE Graveyard_Scene SHALL call `playDawn`.
5. WHEN the dawn counter changes and Reduced_Motion is false, THE Sky SHALL render the Dawn, keyed on the counter so that each increase plays once.
6. WHILE Reduced_Motion is true, THE Sky SHALL NOT render the Dawn.
7. THE Dawn SHALL draw a warm gradient and a rising sun, then fade away through the `animate-dawn` and `animate-sunrise` animations.
8. THE Sky SHALL be hidden from assistive technology with `aria-hidden="true"`.

---

### Requirement 12: Resurrection Reminders

**User Story:** As a job seeker, I want a calendar file with a reminder on each resurrection date, so that I hear of it even with the app closed.

#### Acceptance Criteria

1. THE `upcomingRisings` function SHALL return the Graves whose `resurrectionDate` is on or after the given day and that are not Risen_Graves, ordered by `resurrectionDate`, soonest first.
2. THE `icsEscape` function SHALL escape backslashes, semicolons, commas and newlines as RFC 5545 requires.
3. THE `icsFold` function SHALL fold a line so that no physical line exceeds 75 bytes of UTF-8, each continuation line begins with a space, and no character is split.
4. THE `icsTimestamp` function SHALL convert an ISO datetime to the iCalendar UTC form, for example `20261202T101500Z`.
5. WHEN `buildResurrectionCalendar` receives Graves and a stamp, THE `buildResurrectionCalendar` function SHALL return a VCALENDAR with `VERSION:2.0` that holds one all-day VEVENT per Grave, dated `resurrectionDate`, ending on the next day.
6. THE `buildResurrectionCalendar` function SHALL give each VEVENT a UID of the form `grave-{id}-{YYYYMMDD}@graveyard-shift` and a VALARM with `TRIGGER:PT9H`.
7. WHERE a Grave has a prevention plan, THE `buildResurrectionCalendar` function SHALL list its steps in the VEVENT description.
8. THE `buildResurrectionCalendar` function SHALL end every line with CRLF.
9. THE `reminderFileName` function SHALL return "rise-again-" followed by the company slug, as `tombstoneFileName` forms it, and ".ics".
10. WHEN `upcomingRisings` returns at least one Grave, THE Reminders_Panel SHALL offer a button that saves all of them as `graveyard-shift-resurrections.ics`.
11. WHEN `upcomingRisings` returns none, THE Reminders_Panel SHALL render nothing.
12. WHILE a Grave is not ready to resurrect, THE Resurrection_Panel SHALL offer a "📅 Remind me" button that saves that one Grave's calendar as `reminderFileName(company)`.

---

### Requirement 13: A Limit on the Shared Server Key

**User Story:** As the host of the live demo, I want to cap how often one address can use the server's AI key, so that a script cannot run up the bill.

#### Acceptance Criteria

1. THE `createRateLimiter` function SHALL return a function that allows a key at most `limit` calls within any window of `windowMs` and records each allowed call.
2. WHEN a key has made `limit` calls within the window, THE Rate_Limiter SHALL refuse further calls for that key until older calls leave the window.
3. WHEN the number of stored keys exceeds `maxKeys`, THE Rate_Limiter SHALL forget the least recently used key first.
4. THE `serverKeyLimiter` SHALL allow 40 calls per address per hour.
5. THE `clientAddress` function SHALL return the first address of `x-forwarded-for`, else `x-real-ip`, else "unknown".
6. WHEN `limitServerKey` receives a body that carries a non-empty `userApiKey`, THE `limitServerKey` function SHALL return without consulting the limiter.
7. IF the limiter refuses an address, THEN THE `limitServerKey` function SHALL throw a CoronerError with status 429 that tells the user to try later or use their own key.
8. THE Autopsy_Route, THE Follow_Up_Route, THE Parse_Rejection_Route and THE Verdict_Route SHALL each call `limitServerKey` after resolving the target.

---

### Requirement 14: Form and Setting Checks

**User Story:** As a job seeker, I want impossible dates and thresholds refused, so that my graveyard cannot hold nonsense.

#### Acceptance Criteria

1. WHEN `deathDateProblem` receives a date of death after Today, THE `deathDateProblem` function SHALL return the message "A death can't be dated in the future."
2. WHEN `deathDateProblem` receives a date of death before a non-empty `dateApplied`, THE `deathDateProblem` function SHALL return a message that says it cannot have died before it was applied for.
3. WHEN the date of death lies between `dateApplied` and Today inclusive, THE `deathDateProblem` function SHALL return null.
4. WHEN the date-of-death or date-rejected field of the ApplicationForm fails `deathDateProblem`, THE ApplicationForm SHALL show the message as that field's error.
5. WHEN the Autopsy_Modal's reject date fails `deathDateProblem`, THE Autopsy_Modal SHALL show the problem.
6. WHEN `parseGhostThreshold` receives text, THE `parseGhostThreshold` function SHALL return the number when the trimmed text is one to three digits with a value from 1 to 365, and null otherwise.
7. WHEN the text typed in the toolbar's ghost threshold box is not accepted by `parseGhostThreshold`, THE Toolbar SHALL keep the typed text as a draft, SHALL NOT change the saved threshold, and SHALL set `aria-invalid` on the box.
8. WHEN the ghost threshold box loses focus, THE Toolbar SHALL reset the draft to the saved threshold.

---

### Requirement 15: Late AI Answers Do Not Reopen Closed Dialogs

**User Story:** As a job seeker, I want a slow AI answer to be saved without pulling a closed dialog back open, so that the app does not jump around.

#### Acceptance Criteria

1. THE `isAutopsyOf` function SHALL return true only when the given id is not null and the dialog state is an autopsy dialog for the Application with that id.
2. WHEN `/api/autopsy` answers with an error, THE Home_Page SHALL put the error on the dialog only if `isAutopsyOf` is true for the dialog now open.
3. WHEN `/api/autopsy` answers with a report, THE Home_Page SHALL save the report to the Application in every case, and SHALL replace the dialog's Application only if `isAutopsyOf` is true for the dialog now open.
4. WHEN `/api/follow-up` answers, THE Home_Page SHALL save the draft to the Application in every case, and SHALL replace the dialog's Application only if the open dialog is the ghost dialog for the same id.

---

### Requirement 16: Model Thinking Never Reaches the User

**User Story:** As a job seeker, I want a reasoning model's thinking removed from its reply, so that a follow-up email never carries it to a recruiter.

#### Acceptance Criteria

1. THE `stripThinking` function SHALL remove every `<think>…</think>` block, in any letter case and across lines, and trim the result.
2. THE `parseModelJson` function SHALL strip thinking, SHALL accept JSON inside a ```json fence, and SHALL fall back to the outermost `{…}` in the reply.
3. IF no JSON can be read, THEN THE `parseModelJson` function SHALL return null.
4. WHEN the `/api/follow-up` route receives a text answer, THE route SHALL pass it through `stripThinking` before returning the draft.
5. IF the draft is empty after `stripThinking`, THEN THE `/api/follow-up` route SHALL throw a CoronerError.

---

### Requirement 17: Demo Dates Valid on Every Day

**User Story:** As a judge opening the demo on any date, I want the sample graves to show the states they are meant to show, so that the demo never looks broken.

#### Acceptance Criteria

1. THE Sample_Data SHALL set the date of death of "Spectre Systems" to 190 days before today, computed by `daysAgo`, and the date of death of "Cryptex Ventures" to 8 months before today, computed by `monthsAgo`.
2. WHEN the current date is any day from 1 December 2026 to 31 January 2027, THE Sample_Data graves "Cryptex Ventures" and "Spectre Systems" SHALL satisfy `isReadyToResurrect`.
3. THE Sample_Data SHALL use fictional companies only.
4. THE Sample_Data SHALL contain no Application whose date of death is before its date applied.
5. THE Sample_Data "Banshee Digital" grave SHALL have no autopsy, so that the unexamined-grave omen is visible in the demo.

---

### Requirement 18: Tests Cover the v3 Behaviour

**User Story:** As a developer, I want each v3 behaviour that can be tested as a pure function to be covered by the Test_Suite, so that a regression fails the build.

#### Acceptance Criteria

1. THE Test_Suite SHALL test `risenGraveIds`, `canResurrect`, `planProgress`, `buildResurrectedApplication` and the `risen` and `readyToResurrect` counts of `computeDashboardStats` in the "risen graves" group.
2. THE Test_Suite SHALL test `buildVerdictCases`, `sanitiseVerdictCases` and `validateVerdict` in the "verdict cases" group.
3. THE Test_Suite SHALL test `wrapText` and `tombstoneFileName`.
4. THE Test_Suite SHALL test `addDays`, `daysBetween`, `endOfDay` and `graveyardAt`.
5. THE Test_Suite SHALL test `computeYearInTheGrave`.
6. THE Test_Suite SHALL test `autopsyScript`, `verdictScript` and `pickCoronerVoice`.
7. THE Test_Suite SHALL test `upcomingRisings`, `icsEscape`, `icsFold` and `buildResurrectionCalendar`.
8. THE Test_Suite SHALL test `createRateLimiter`, `deathDateProblem`, `parseGhostThreshold` and `stripThinking`.
9. THE Test_Suite SHALL test the Sample_Data graves on every day from 1 December 2026 to 31 January 2027.
10. THE Test_Suite SHALL pass under `TZ=America/New_York` as well as the developer's own time zone.
