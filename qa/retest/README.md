# Deadline Zero · UX retest

13 December 2026 · Working tree with concurrent account and UI changes

The [original review](../UX-QA-REVIEW.md) describes the earlier revision. This retest records evidence for the updated journey. It does not certify every finding as closed.

## Tested with the live local API

Chromium ran the production frontend against the Express app with a separate PostgreSQL cluster on a private socket. Both migrations ran against that disposable database. All 15 backend and 2 frontend tests passed, including the concurrent completion check. The cluster was stopped after testing.

1. Sign up with synthetic details, save a routine and open the first-task action at 390 × 844.
2. Create two Work tasks, critical “Submit thesis” followed by low-priority “Buy milk”. Choose two hours for each. The Work filter shows both and their estimates are 120 minutes.
3. Generate the local plan, reload and start the selected task. The active timer shows the thesis and Finish Mission is visible on the phone.
4. Start a recharge, reload, resume and finish. The confirmation reported one second of focus and +100 XP. The session was intentionally short.
5. Visit analytics at desktop width. Rebuild the remaining plan. The thesis is absent and Buy milk remains.

## Additional checks

- A separate browser run used simulated responses to verify the mobile drawer, calendar entry into task creation, draft retention on failed create, retry, plan persistence, one start request and one completion request.
- Date tests cover local midnight, month boundaries, overlapping and out-of-day commitments, elapsed commitments, and daylight saving changes.
- Frontend type checking, lint and the production build passed.

## Limits

Planning used the local scheduler. Live Gemini, physical phones, full assistive technology testing, cross-device timer continuity and long-duration background behavior remain unverified. The plan, break snapshot and temporary focus notes use browser session storage. The saved routine and task list come from the server. Deletion still removes associated history after confirmation. No migrations ran against the configured customer database as part of this retest.
