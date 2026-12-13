# Deadline Zero · QA and UX release review

**13 December 2026 · main · f657af4 · Recommendation: hold public release**

> **Revision note.** The findings cover the clean checkout at the start of the review. Package manifests, lockfiles and the Prisma schema changed concurrently during report writing. The [working tree recheck](#working-tree-recheck) records separate build failures. Those changes require a fresh test after integration.

A new user can finish six onboarding screens and still have no way to start working on a phone. A returning user can see their name and stats while the main planning button silently ignores them. Even when planning works, the next screen can promote a different task. These failures interrupt the central promise of Deadline Zero. The first design priority is a reliable path from **one task to one saved focus session**.

Two findings need immediate attention before handling real user data. Passwords are stored and returned in plain text. The server also lacks a trustworthy account boundary. The review found these issues in source and isolated testing. It did not investigate whether anyone has accessed another person's data.

## Where the journey breaks

| Stage | What the user experiences | Findings |
|---|---|---|
| Discover and sign up | A compelling demo promises personalization. Empty credentials pass and recovery goes nowhere. | 01, 02, 19, 20 |
| Set up and return | Preferences disappear. A failed save looks successful. Returning users can need a reload. | 03–05 |
| Reach the first task | The phone menu is empty. The dashboard invites a new user to start a nonexistent mission. | 06, 07 |
| Capture and manage work | Two hours become two minutes. Dates shift, filters hide work, edits are missing and failures discard drafts. | 08–11, 21 |
| Build a plan | Finished work returns, availability is incorrect, and malformed output can blank the app. | 12–14, 22 |
| Start and sustain focus | The chosen task changes. Sessions get stranded and phone controls are unreachable. | 15–17, 23 |
| Finish and review | Success appears before saving. Retry can double XP. Estimates, random data and fixed numbers appear as progress. | 18, 24, 25 |
| Navigate, recover and leave | Controls look actionable but lead nowhere. Keyboard focus escapes the dialog. Several routes are unfinished. | 26–28 |

**28 findings · 2 P0 · 20 P1 · 5 P2 · 1 P3.** P0 means account safety or confidentiality is at risk. P1 means a core journey is blocked, work can be lost or a material result is wrong. P2 means meaningful friction or a misleading experience with a workaround. P3 covers lower-impact polish. Groups below represent related defects with a common fix or acceptance test.

**Evidence.** Browser observations use a production frontend build with the real Express handlers and services in a local test harness, synthetic records and an in-memory Prisma substitute. “Injected” indicates a simulated failure or model response. “DB” identifies a separate PostgreSQL check. “Source” identifies code review. Paths below are relative to `frontend/src/` (UI) or `backend/src/` (API) unless otherwise marked.

## Account safety

### 01 · P0 · Passwords are stored and returned in plain text

**Source and DB.** Signup writes the supplied password directly. Login compares it directly. Both handlers return the complete user object. The user-list service also selects every user field. A password can therefore leave the service through ordinary responses. The synthetic DB test confirmed the returned value could be used to sign in. No existing users' passwords were inspected.

**Pass when** the service stores only a salted password hash, verifies it server-side, returns an explicit list of safe fields on every route and restricts user listing. If this build has handled real credentials, review exposure and plan a credential reset before reopening access.

API `services/auth.service.js:4–37`, `controllers/auth.controller.js:14–17,35–38`, `services/user.service.js:10–13`, `routes/user.routes.js:6–8`.

### 02 · P0 · The workspace has no reliable account boundary

**Browser and source.** Opening the public landing page produced two task requests and two routine requests before sign-in. Workspace routes render without a session. No server authentication layer establishes ownership. Task listing makes the owner filter optional, and mission completion ignores the user argument. The routine and task contexts can retain pre-login results. A plan request can then include stale task notes and routine details in an external model prompt. Actual disclosure was not assessed.

**Pass when** public pages issue no private requests, the server derives identity from a verified session and checks ownership for every read and write, logout invalidates that session, and switching accounts clears cached data. Verify with two isolated test accounts. Minimize what leaves the service for planning and explain that use before submission.

UI `main.tsx:9–16`, `App.tsx:20–43`, `context/TaskContext.tsx:89–105`. API `app.js:13–31`, `services/task.service.js:24–35`, `services/mission.service.js:4–26,45–55`, `services/plan.service.js:45–58`.

## Onboarding and first use

### 03 · P1 · Returning users can’t build a plan until they refresh

**Browser.** Save a routine, log out, log back in and press **Build Today's Plan**. The greeting and level load, but the click emits no plan request. Refreshing the same dashboard restores planning. Both providers mount twice above the router and load only at mount. Login writes local storage without refreshing either context. The dashboard silently returns if the routine is absent.

**Pass when** one set of providers loads after identity is known and reloads on account changes. Show distinct loading, setup required and retry states. Test login with a saved routine and with incomplete setup.

UI `main.tsx:11–15`, `App.tsx:22–24`, `pages/Login.tsx:23–27`, `context/RoutineContext.tsx:62–64`, `pages/Dashboard.tsx:137–141`.

### 04 · P1 · Failed onboarding looks complete

**Injected.** Fail the routine save on the last step. The app still enters the dashboard. Planning does nothing, and Settings cannot recover the routine. The context catches the error and resolves. On the server, replacing a routine deletes existing commitments before inserting the new ones in separate operations.

**Pass when** a failed save keeps the user's inputs, explains what happened and offers retry. Navigate only after confirmation. Store routine and commitment changes in one transaction so failure preserves the previous routine.

UI `pages/Onboarding.tsx:50–69`, `context/RoutineContext.tsx:53–59`. API `services/routine.service.js:34–97`.

### 05 · P1 · Onboarding drops the choices it promises to use

**Browser and source.** Choose Evening, 90 minutes, a goal and a class. The preview counts an active goal and says AI built a profile. The save contains none of the peak, session length or goals. Work hours equal wake-to-bed, all blocks become Monday–Friday and the timezone is fixed to Asia/Kolkata. There is no day picker or overlap check. The preview's 84% is a constant.

**Pass when** choices survive reload, appear in an editable routine, and affect a generated plan. Let users set recurrence and timezone, validate blocks, and remove questions or claims that have no effect.

UI `pages/Onboarding.tsx:25–32,50–66,238–249,324–370,437–470,630–636`. Schema `backend/prisma/schema.prisma:29–51`.

### 06 · P1 · Mobile navigation and logout disappear

**Browser, 390 × 844.** Open the menu from Dashboard. The drawer contains only a close control. It reuses a sidebar whose root is hidden below the desktop breakpoint. A new user cannot reach Tasks, Mission Center, Analytics, Profile, Settings or Logout through this menu.

**Pass when** all destinations and logout are visible and operable at phone widths. Selecting a destination should close the drawer and focus the new page. Apply desktop visibility rules to the desktop container only.

UI `components/layout/Navbar.tsx:41–50`, `components/layout/Sidebar.tsx:59–91`.

### 07 · P1 · The first plan ends in a dead button

**Browser.** Finish onboarding with zero tasks. Build a plan. The dashboard says “Here is the best plan for today” and “No recommended mission” together. Start Mission stays enabled and does nothing. Mission Center also has no first-task action.

**Pass when** an empty account leads directly to **Add your first task**. Distinguish an empty list from everything being finished. Offer planning only when at least one task qualifies and mission start only when there is a selected task.

UI `pages/Dashboard.tsx:146–166,245–288`, `pages/Mission.tsx:98–101,161–188`. API `services/plan.service.js:15–21`.

## Task management

### 08 · P1 · Duration changes units and advanced options vanish

**Browser.** Choose 2 hrs, Hard and Split task. Save. The request carries 2 minutes and the card displays 2 min. Only the first number is parsed. Hard and Split are omitted, then reset to medium and false. The timer and analytics inherit the bad estimate.

**Pass when** durations round-trip in minutes, 2 hours gives 120 minutes throughout, invalid custom values get inline feedback and every visible option has a saved effect.

UI `pages/Tasks.tsx:234–249,331–389`, `context/TaskContext.tsx:41–66`, `components/mission/MissionMode.tsx:17–21`.

### 09 · P1 · Deadlines move across days

**Browser with fixed clock.** At 01:30 IST on 13 December, New Task defaulted to 12 December. A task explicitly due 13 December showed “Tomorrow” that same morning. The form takes a UTC date, the server parses a date-only value as a timestamp, and the dashboard rounds elapsed hours up to days. Later that day the same due date falls out of Upcoming. Clearing a deadline maps it to the present.

**Pass when** the product defines date-only versus timed deadlines, preserves “no deadline,” compares local calendar dates consistently, and keeps overdue work visible. Test near midnight in India and a timezone west of UTC.

UI `pages/Tasks.tsx:45–50,236`, `context/TaskContext.tsx:44`, `pages/Dashboard.tsx:120–135`. API `controllers/task.controller.js:25–36`.

### 10 · P1 · Category filters hide saved tasks

**Browser and DB.** Create a Work task. It appears under All as WORK. Selecting Work reports “Nothing on your plate yet.” PostgreSQL returned uppercase WORK. The client casts the value to title case without converting it. Category icons and mission resource defaults also use title case. A search with no matches produces the same misleading first-task message.

**Pass when** every category round-trips, its filter returns the saved item and empty searches offer **Clear filters**. Rename All to Open if it continues to exclude completed tasks.

UI `context/TaskContext.tsx:48,61–63`, `pages/Tasks.tsx:39–55,110–126,154`, `components/mission/MissionMode.tsx:46–53`.

### 11 · P1 · A failed task save discards the draft

**Injected.** Return an error on task creation. The modal closes immediately. The task never appears and there is no explanation or retry. Fetch, update and delete failures also go to the console. A failed list load can look like an empty account.

**Pass when** create awaits confirmation, preserves the draft on failure and prevents duplicate submissions. Distinguish loading, failed, genuinely empty and filtered lists. Explain failed updates or deletions at the affected card.

UI `pages/Tasks.tsx:140–146`, `context/TaskContext.tsx:89–146`.

## Planning and focus

### 12 · P1 · The planner recommends finished work

**Browser.** Complete the only task, confirm it is under Completed, then rebuild the plan. Review notes returns as today's mission. The client sends lowercase `completed`. The planner excludes only uppercase `COMPLETED` and sends the original list to the model. It also expects `estimatedDuration` while the client sends `duration`, so scoring defaults to 60 minutes.

**Pass when** one validated task format drives ranking, the model prompt and Mission Center. A completed-only account must show an all-done state. Verify estimates of 15 and 120 minutes reach ranking unchanged.

UI `context/TaskContext.tsx:30–51`, `pages/Dashboard.tsx:78–79,148`. API `services/plan.service.js:10–32,48–49`, `utils/decisionEngine.js:49–60`.

### 13 · P1 · Focus availability and probability can contradict the user's day

**Browser and source.** At about 01:12, a 07:00–23:00 routine showed more than 21 hours available. The calculation includes time before waking and subtracts every commitment, even on other days, after it ended or when blocks overlap. An 18:00 check with sleep at 23:00 and a finished 09:00–17:00 class would show zero instead of five hours.

The 95% score is a priority and urgency sum. A past deadline receives the largest urgency bonus, work hours earn points merely by existing, and later times subtract fixed amounts. The recommended task automatically gets a high-risk flag if it appears in Upcoming. These labels imply precision that the logic does not support.

**Pass when** availability is the union of remaining free intervals inside today's waking hours in the user's timezone. Separate urgency from feasibility. Show an explained priority score until completion probabilities have been validated. Base risk on time needed versus time left.

UI `utils/focusCalculator.ts:4–35`, `pages/Dashboard.tsx:225–242,502–522`. API `utils/decisionEngine.js:27–86`.

### 14 · P1 · Planner failures produce false success, silence or a blank app

**Injected.** An unavailable model produced a single fixed 09:00–10:00 slot, even though the UI calls it the best plan. A failed plan request silently returned to the original screen. A valid JSON object containing a schedule array instead of a top-level array caused a map error and an empty React root. This tests resilience to model output shape. It does not establish how frequently a live model would return that shape.

**Pass when** both boundaries validate event shape, times, task IDs, conflicts and duration. A degraded plan must be identified and feasible. Keep the previous view usable and offer retry or manual planning. Add a rendering error boundary.

API `services/plan.service.js:34–86`. UI `pages/Dashboard.tsx:137–160,435–451`, `App.tsx:20–43`.

### 15 · P1 · Starting the plan can switch tasks and create two active missions

**Browser.** Add critical “Submit thesis” first and low-priority “Buy milk” second. Build the thesis plan, then click **Start Mission**. The server creates an active thesis mission. Mission Center recommends Buy milk because it picks the first pending item in newest-first order. Starting again creates another active row. The UI reports Medium for a low-priority task and hard-codes 3 PM, 7 PM and Tomorrow. “Start Later” invokes start immediately.

**Pass when** the selected task ID survives navigation, one action leads to its briefing and one active session exists after Begin. A second click must resume the same session. Display the real priority and schedule. Deferring should ask for a time or return the item to the queue.

UI `pages/Dashboard.tsx:82–92,165–172`, `pages/Mission.tsx:20–37,125–158,172–179`. API `services/task.service.js:32–35`, `services/mission.service.js:4–26`.

### 16 · P1 · Refresh and exit strand active sessions

**Browser and source.** Start a mission, begin focus and reload. The timer disappears while the stored mission remains ACTIVE. Closing the briefing or leaving clears local state only. Dashboard fetches the active mission but never renders it. Quick Notes, resource choices, the remember toggle, recharge data and integrity are local. The parent ignores the supplied finish statistics.

**Pass when** briefing cancellation creates no active work, reload restores the correct timer and saved notes, and pause, interrupt, resume and abandon have persistent outcomes. Warn before discarding notes. Persist preferences only with the user's choice.

UI `pages/Mission.tsx:15–16,40–65,82–88`, `components/mission/MissionMode.tsx:29–58,184–205,338–342,490–511`, `pages/Dashboard.tsx:66,82–92`. API `routes/mission.routes.js:6–9`.

### 17 · P1 · Phone users cannot finish or leave a mission normally

**Browser, 390 × 844.** Start from the Mission Center route to isolate this from the menu issue. After the coach fades, Finish Mission is still below the viewport. Its top was at y=888 and stayed there after scrolling. Recharge began at x=425, with Exit farther right. The full-screen container hides overflow. The initial floating panels also cover content.

**Pass when** the title wraps, controls fit or stack, mission content scrolls, and Finish and Exit remain reachable on short screens, with long task names, text zoom and the notes keyboard open.

UI `components/mission/MissionMode.tsx:248–255,355–404,517–529`.

### 18 · P1 · Completion is announced before saving, and retry pays twice

**Browser and injected failure.** Click Finish Mission. The first celebration appears while the mission is still ACTIVE. Only **Return to Dashboard** sends completion, then a redundant task update and analytics request, then a second celebration. Closing at the first screen loses completion.

In a separate high-priority run, start at 70 XP and fail only the analytics fetch after completion. XP reaches 140, but the same Return button remains. Retry once. XP reaches 210 for one mission, and the dialog says “+210 XP Earned”. The server increments on every completion and writes mission, task and XP separately. The UI uses the cumulative balance for the reward.

**Pass when** Finish commits one atomic, idempotent transition. Return the awarded delta and new totals from that operation. Repeated clicks, simultaneous requests or retry after a lost response must award once. Show one result only after confirmation. Refreshing analytics must never resubmit completion.

UI `components/mission/MissionMode.tsx:190–198,750–784`, `pages/Mission.tsx:40–59,69–80`, `components/mission/MissionComplete.tsx:49–67`. API `services/mission.service.js:45–86`.

## Additional UX, retention and trust findings

### 19 · P2 · The landing page sells capabilities users cannot find

**Browser and source.** The phone landing page reserves a large blank area and hides the product preview. Nine tall sections separate the opening and closing calls to action. Calendar-aware predictions, automatic weekly Rescue Mode, personalized learning and streak growth are advertised. Calendar is a placeholder. The rescue view is a scripted demo and the coach uses fixed messages.

**Pass when** the first screen shows a compact, representative task-to-focus example on both sizes. Label future features and examples explicitly. Keep signup accessible without the long scroll.

UI `pages/Landing.tsx:8–16,43–54,79–110`, `components/landing/InteractiveDashboard.tsx:278–299`, `components/mission/MissionMode.tsx:222–228`.

### 20 · P1 · Signup accepts a blank password and recovery is unavailable

**Browser and source.** Enter a valid synthetic email and leave name and password empty. The isolated service accepted the account and moved to onboarding. The inputs lack required validation, and the server accepts the submitted strings. “Forgot password?” keeps the user on Login. Errors use browser alerts and raw service messages.

**Pass when** both layers reject invalid credentials, field-specific errors retain input, duplicate submits are prevented, and a working reset journey gives safe feedback.

UI `pages/Signup.tsx:15–32,63–106`, `pages/Login.tsx:14–30,61–100`. API `services/auth.service.js:4–37`.

### 21 · P1 · A single click can erase history, and there is no edit path

**Browser and DB.** The task card offers a completion toggle and a hover-only X. No editor opens for a wrong deadline or truncated notes. The X deletes immediately without confirmation or undo. In PostgreSQL, deleting a completed task removed its mission from history and left 70 XP. The schema cascades deletion to missions and resources.

**Pass when** users can edit a task, read its full notes, and reach a named action menu by keyboard or touch. Prefer reversible archive. Explain the history impact before permanent deletion and make history and XP consistent with the chosen retention policy.

UI `pages/Tasks.tsx:153–214`. Schema `backend/prisma/schema.prisma:84–97`. API `services/task.service.js:60–72`.

### 22 · P2 · A generated plan disappears on navigation

**Browser.** Build a schedule, visit Tasks and return. Build Today's Plan has replaced the schedule. There is no same-day resume or explicit replan action. Timeline entries show a start time and title only. The hero and cards repeat the same probability and rationale above useful work.

**Pass when** the current plan survives navigation and refresh, shows start and end times, signals changes that make it stale and offers replan. Put the next task and schedule above secondary metrics and show the rationale once.

UI `pages/Dashboard.tsx:65–81,223–288,296–338,428–489`.

### 23 · P2 · The timer and distraction flow give unreliable feedback

**Source.** The interval decrements by ticks rather than elapsed time. At zero the countdown stops but focus seconds keep growing. A two-minute blur triggers a self-report about resources, while time away can still count as focus. A user can be working in an approved editor and receive an interruption prompt. The recharge reason has no recorded outcome.

**Pass when** elapsed time remains accurate through backgrounding and sleep, breaks and interruptions are accounted for, expiry offers finish or extend, and the interface explains what it can observe. Test with a controlled clock and a real backgrounded tab.

UI `components/mission/MissionMode.tsx:67–149,166–205,622–649,681–718`.

### 24 · P1 · Analytics displays activity that never happened

**Browser, source and DB.** Checking off a 90-minute task without starting a mission produced 1.5 focus hours. Immediate mission completion in PostgreSQL did the same. The service sums estimates, uses update dates as completion dates and awards First Mission based on task counts. Weekly Progress counts all tasks. The 12-week heatmap uses random values. Dashboard shows 12 days, the first completion shows 12 → 13 and 81% → 90%, while the next view shows zero streak. The navbar retains old XP until remount.

**Pass when** zero work produces zero activity everywhere. Derive focus from measured session time, retain completion events, apply the user's week and timezone, compute streaks once and refresh shared stats. Repeated reloads must produce identical historical cells. Separate estimates from measured time.

API `services/analytics.service.js:19–30,43–77`, `services/achievement.service.js:9–23`. UI `components/analytics/ContributionHeatmap.tsx:1–5`, `pages/Dashboard.tsx:340–379`, `components/mission/MissionMode.tsx:762–779`, `components/layout/Navbar.tsx:17–30`.

### 25 · P2 · Analytics can remain in a permanent loading state

**Injected and source.** Fail the main analytics request. Loading analytics remains with no retry. The sequential history and achievements requests share one catch, so history failure also skips achievements and empty arrays resemble no activity.

**Pass when** each panel can load, fail, retry or be empty independently. A slow request needs an explicit timeout and recovery path.

UI `pages/Analytics.tsx:40–68,488–498`, `lib/api.ts:3–5`.

### 26 · P2 · Workspace controls lead to dead ends

**Browser and source.** Profile, Settings and Calendar render placeholder text. Calendar has no sidebar entry. Global search accepts typing without results, while the adjacent task search works. The bell has a permanent unread marker, the avatar points to a sample profile image, and priority rows look clickable without actions. Unknown paths render blank.

**Pass when** each visible affordance works or is removed. Prioritize routine editing and account recovery. Use a single working search scope and provide a navigable missing-page state.

UI `pages/Profile.tsx:1–13`, `pages/Settings.tsx:1–13`, `pages/Calendar.tsx:1–13`, `components/layout/Navbar.tsx:101–118`, `pages/Dashboard.tsx:396–420`, `App.tsx:25–40`.

### 27 · P1 · Keyboard focus can reach Delete behind the task dialog

**Browser and source.** Open New Task with an existing task. Escape does not dismiss it. Shift+Tab twice from the title moves focus behind the overlay onto the underlying delete button. Icon-only controls lack accessible names, labels are disconnected from fields and onboarding choices are click-only divs.

**Pass when** the modal has an accessible name, contains focus, handles Escape safely and restores focus on close. Provide explicit names and state for task actions, associate labels and use keyboard-operable selection controls. Retest with keyboard alone and a screen reader.

UI `pages/Tasks.tsx:175–192,251–299`, `pages/Onboarding.tsx:338–369`, `pages/Login.tsx:61–94`.

### 28 · P3 · Page context is inconsistent after navigation

**Browser.** At the same moment the header says Good morning and the hero says Good Evening. Returning to Dashboard after scrolling Analytics left the main pane 268 px down in one run. The primary heading was above the viewport.

**Pass when** one greeting reflects local time, first visits have appropriate copy, and new destinations start at their heading with sensible keyboard focus. Preserve scroll intentionally on Back.

UI `pages/Dashboard.tsx:193–198`, `components/layout/Navbar.tsx:31–36`, `components/layout/DashboardLayout.tsx:11–15`.

## Recommended repair sequence

| Order | Owner | Release check |
|---|---|---|
| 1 · Protect accounts | API + frontend | Resolve 01, 02 and 20. Verify isolation between two synthetic accounts, signed-out routes, password handling and session expiry. |
| 2 · Make first use reliable | Product + frontend | Resolve 03–07 and 27. Starting from signup, save a routine, create the first task and reach its briefing with keyboard only and on a phone. Repeat after a failed save and a fresh login. |
| 3 · Make task data dependable | Frontend + API | Resolve 08–14 and 21. Round-trip every task field. Include zero, overdue, completed-only, custom-duration and conflicting-schedule cases. Check model outage and wrong-shaped JSON. |
| 4 · Preserve one mission throughout | API + frontend | Resolve 15–18 and 23. Run the two-task example, reload mid-focus, leave and resume, then interrupt the completion response. Expect one history entry, one XP award and consistent task status. |
| 5 · Restore trust and simplify | Product + design + engineering | Resolve 19, 22 and 24–28. Check a zero-activity account, a known week of events, route transitions and recovery. Remove unsupported promises and dead controls before marketing them. |

**Suggested dashboard behavior**

| User state | Primary action | Supporting information |
|---|---|---|
| Routine missing or failed | Finish setup / Retry | Saved inputs and an explanation of what is missing |
| No tasks | Add first task | Title, deadline and duration up front. Keep advanced fields optional. |
| Tasks available | Build today's plan | Pending and overdue work, actual availability |
| Plan ready | Start the named task | Time range, why it comes first, edit or replan |
| Active session | Resume the named task | Time remaining, notes, break or end |
| Everything complete | Review progress | Actual focus, XP gained, next scheduled work |

## Verification record and limits

- **Browser coverage.** Chromium 160 at 1440 × 900, with a 1280 × 720 completion check and selected 390 × 844 phone flows. Covered all 11 declared routes plus an unknown route. Tested landing navigation, signup, onboarding, return login, task search/create/filter/complete/reopen/delete, planning, briefing, timer, recharge, early resume, quick notes, finish, analytics, account pages and logout. The viewport tests simulate layout, not physical iOS or Android devices. Long-duration expiry and distraction thresholds were reviewed in source. No full screen-reader or cross-browser certification.
- **What worked.** The frontend production build and its TypeScript check passed. Desktop navigation and sign-out worked. Basic task search, manual completion and reopening worked. Recharge and early resume worked in the foreground. A correctly shaped synthetic schedule rendered.
- **PostgreSQL.** Waited through database startup until the connection succeeded. Ran a separate service-level integration check against the configured database using a synthetic account inside a forced-rollback transaction. Verified signup/login, one saved commitment, task creation, mission completion, statistics and task deletion. Scoped the task service's otherwise unfiltered, unused user lookup to the test account. Verified zero test accounts remained. The browser walkthrough did not use live customer data.
- **AI and connectivity.** Model calls were replaced with a valid schedule, an unavailable model and a wrong-shaped response. No real task data was sent to an AI service. Live model availability, latency and recommendation quality remain unverified. HTTP errors were simulated locally. External browser assets were blocked, so screenshots can show the avatar fallback.
- **Build and test debt.** Root `npm run build` failed with TS18003 because `tsconfig.app.json` targets a missing root `src`. Under `frontend/`, `npm run lint` runs only `tsc --noEmit` and passed. The production build passed with a 657.58 kB JavaScript chunk warning (202.45 kB gzip). No tracked test suite or test scripts were found. The root and frontend READMEs are starter instructions. Document the actual frontend/API/database setup, choose a canonical build command and automate the release checks above.
- **Evidence.** The review used synthetic examples from independent runs. Comparing account totals across different scenarios is not meaningful. Source references apply to the reviewed revision. No application code was changed.

## Working tree recheck

The working tree changed after the browser and DB runs. The following observations apply only to that intermediate state and are outside the 28 findings. The QA review added files only under `qa/` and left the other changes intact.

| Check | Result during recheck |
|---|---|
| Frontend type check | TS2503, missing React namespace in Analytics, Login and Signup. The revised root build now invokes this check. |
| Frontend production build | Vite could not resolve `shadcn/tailwind.css` from `frontend/src/index.css:3` after dependency changes. |
| Backend app import | Node could not resolve `@google/genai` from `backend/src/services/plan.service.js:1`. |
| Account migration | The new schema introduces password hashes and sessions. At recheck the auth service still referenced the previous password field. No migrations were applied by QA. Verify the full authentication transition and existing-account recovery before closing 01 or 02. |

Once the changes settle, rerun from a clean install, exercise migration against a disposable database, and repeat the release checklist. A schema change alone cannot establish that account isolation or password handling is fixed.
