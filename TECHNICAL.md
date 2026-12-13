# Deadline Zero technical guide

[Back to the project overview](README.md)

Deadline Zero turns a task list into a rolling seven-day schedule. Users set working hours and recurring commitments, choose a focus mission, and track completed work, focus time, XP and streaks. Planning works locally on the server. Gemini ranking is optional.

**Upgrading an existing installation?** Read [Existing database upgrade](#existing-database-upgrade) first. Migration `0002_secure` removes plaintext passwords. Existing users keep their accounts but must set new passwords through verified recovery.

[Quick start](#quick-start) · [Configuration](#configuration) · [Architecture](#architecture) · [API](#api) · [Migration](#existing-database-upgrade) · [Testing](#testing) · [Deployment](#deployment) · [Troubleshooting](#troubleshooting)

## Quick start

Use Node.js 24 or newer, npm and a running PostgreSQL server. The examples use a POSIX shell and start at the repository root. Install the three packages from their lockfiles.

```sh
npm ci
npm ci --prefix backend
npm ci --prefix frontend
npm --prefix backend run generate
```

### New local database

1. Create an empty database named `deadline_zero` using your PostgreSQL client. With local PostgreSQL tools and a role that can create databases, run `createdb deadline_zero`.
2. Create `backend/.env` from `backend/.env.example` if it does not exist. Set `DATABASE_URL` to the new database. Check the effective host, database and schema, including any exported shell variables, before running Prisma. Keep credentials out of Git and terminal output.
3. From the repository root, apply all pending migrations and start the API.

```sh
(cd backend && npx prisma migrate deploy && npx prisma migrate status)
npm --prefix backend run dev
```

In a second terminal, run `npm run dev` from the root. Open [the web app](http://localhost:3000). The [API health check](http://127.0.0.1:4000/) returns `{"success":true}` when Express responds. It does not check PostgreSQL connectivity.

Create a test account with a password of 8–128 characters. Save a routine, create a task that fits today's remaining time, check its automatic placement and start a mission. Finish it and check Analytics. If the day has no available slots, start from Tasks or adjust the routine in Settings.

## Configuration

| Variable | Location | Purpose |
|---|---|---|
| `DATABASE_URL` | Backend | PostgreSQL connection string for Prisma. The example uses `postgresql://localhost:5432/deadline_zero`. |
| `SERVE_WEB` | Backend | Set to `true` to serve the built frontend and API together. Health check moves from `/` to `/health`. |
| `APP_ORIGIN` | Backend | Exact browser origin. Defaults to `http://localhost:3000` in development. Production requires HTTPS with no path or trailing slash. |
| `PORT` | Backend | Defaults to `4000`. The local Vite proxy targets this port. |
| `NODE_ENV` | Backend | Set to `production` on the deployed API to enable secure cookies and production origin checks. |
| `VITE_API_URL` | Frontend, build time | Defaults to `/api`. See `frontend/.env.example`. An override must include the API prefix. |
| `VITE_RECOVERY_CONTACT` | Optional public text on the reset screen. Set a support channel or operator contact at frontend build time. |
| `GEMINI_API_KEY` and `GEMINI_MODEL` | Backend only | Optional credentials and supported model identifier for user-selected ranking. Leave both unset for local planning. |
| `TEST_DATABASE_URL` | Test process | Separate, migrated local PostgreSQL database for integration tests. Export it in the test shell. |

The web client uses the [Vite proxy](frontend/vite.config.ts) in development. If you change the API port, update the proxy target or use an explicit API URL with the same browser hostname. Values bundled into the frontend are public. Never put database credentials, reset codes or provider keys there.

## Architecture

The browser runs React 19, TypeScript, React Router, Tailwind CSS and Motion. Axios sends requests to Express 5. The API validates inputs with Zod, resolves the session owner and queries PostgreSQL through Prisma 6.

| Location | Responsibility |
|---|---|
| [Frontend routes](frontend/src/App.tsx) | Public landing, login, signup and reset pages. A session check gates onboarding and workspace pages. |
| [Pages](frontend/src/pages) and [components](frontend/src/components) | Dashboard, tasks, calendar, mission timer, analytics, profile and settings. The landing tour uses the actual pages with sample data. |
| [Client state](frontend/src/context) and [API client](frontend/src/lib/api.ts) | Session, task and routine state, credentialed requests and expired-session redirects. |
| [API entry point](backend/src/server.js) and [middleware](backend/src/app.js) | Startup, origin checks, request limits, security headers and error responses. |
| [Authentication](backend/src/routes/auth.routes.js) and [private routes](backend/src/routes/api.js) | Session lifecycle, input validation and owner-scoped operations. |
| [Services](backend/src/services) and [utilities](backend/src/utils) | Password hashing, scheduling, scoring, mission transactions, achievements and reporting. |
| [Schema](backend/prisma/schema.prisma) and [migrations](backend/prisma/migrations) | Database definitions and versioned SQL. The partial unique index for active missions lives in SQL. |
| [Backend tests](backend/test) and frontend tests (`frontend/test`) | API integration and unit tests using the Node test runner. |

### How data moves

- **Accounts.** Signup stores a salted scrypt hash. The server issues a 12-hour HttpOnly, SameSite=Lax cookie and stores a digest of the session token. Logout revokes that session. Recovery revokes all sessions for the account.
- **Routines.** Each user can have one routine with a time zone and recurring commitments. Saving replaces the commitment list in one nested database write. Weekdays use Sunday `0` through Saturday `6`. Optional `preferredWorkStart` and `preferredWorkEnd` narrow the waking window. The scheduler stops at midnight for overnight routines.
- **Planning.** The local planner fits eligible open tasks around commitments over seven calendar days. Gemini ranking is available for up to 100 eligible tasks. Opt-in Gemini ranking sends temporary indexes, priorities, durations and hours until deadlines. Task names, notes and routines stay out of that request. Invalid output, missing configuration or a timeout falls back to local ordering.
- **Missions.** One active mission is allowed per user. Completion updates the mission, task, XP and streak in a transaction. Interruption leaves the task open. Deleting a task also deletes its related mission history and resources.
- **Progress.** Analytics counts completed tasks by completion time and sums recorded mission focus seconds. Planned work dates and time blocks are stored on tasks in PostgreSQL. The browser caches in-progress focus state in session storage. The database remains authoritative for completed records.

### Planning and recommendations

- [Planning service](backend/src/services/plan.service.js) reads the routine and open tasks, excludes active missions and separates missed work. Local order uses the earliest deadline first, undated tasks last, then descending [decision score](backend/src/utils/decisionEngine.js) for ties. Gemini can change the order on explicit builds. Automatic updates use local ranking.
- [Weekly scheduler](backend/src/services/week.js) builds free intervals in the routine time zone for today plus six days. It places user-selected dates first, then assigns each remaining task to the first interval that fits before or on its deadline. It preserves shorter gaps for later tasks. A confirmed date can be after the original deadline. The dashboard flags that conflict. Dates beyond the horizon retain their date without a time block.
- Task creation, edits, deletion, confirmed rescheduling, splitting and mission completion trigger a planning attempt. A failed automatic plan does not roll back the original save. Rebuild manually after a failure or a routine change. The horizon advances when planning runs. There is no nightly scheduling job.
- A missed block or overdue task stays outside automatic placement. Recovery proposals use remaining gaps and require confirmation. A proposal reserves no time in storage. A confirmed split produces two independent tasks with the same deadline and separate mission rewards.
- [Dashboard advice](frontend/src/components/PlanAdvice.tsx) previews local placement without saving. The suggested time can change if the plan changes or Gemini supplied a different order. Deadline warnings describe the current placement attempt, not a mathematical guarantee of infeasibility.
- Timer extensions reserve additional minutes from the current time and replan other tasks. The server rejects overlap with a recurring commitment or crossing midnight. Extra timer minutes are kept in browser session storage. Completing a mission triggers another plan update.
- Estimate suggestions use the latest 100 completed missions with at least one recorded focus minute. For each category, take up to ten recent actual-to-estimated duration ratios with valid estimates. Require three samples and a lower median above 1.05. Cap the multiplier at three. The editor rounds up to five minutes, capped at 1,440 minutes.

### Achievement lifecycle

The server calculates eligibility from the current account’s tasks, XP, completed missions and active streak. An eligible badge has `ready: true` until claimed. Reopening a task or losing a streak can change eligibility before a claim. After a claim, the badge remains unlocked even if the underlying progress later drops. Existing qualifying accounts can claim their badges after upgrading.

The browser shows a notice on completion and links to Analytics. Selecting **Unlock** asks the server to recheck eligibility. A unique account and badge pair prevents duplicate claims. Only a newly saved unlock plays the celebration. Reduced motion keeps the confirmation and skips the animation. Claiming adds no extra XP.

## API

The table uses paths relative to `/api`. The health route is `GET /` on the API server. Use JSON for request bodies. All writes require `X-Deadline-Zero: 1`. The client sends cookies automatically. The API derives account identity from the session, so clients should omit `userId`.

| Method and path | Behavior |
|---|---|
| `POST /auth/signup`, `POST /auth/login` | Create an account or sign in. Both issue a session and return public profile fields. |
| `POST /auth/reset` | Consume a single-use code and set a new password. |
| `GET /auth/me`, `POST /auth/logout` | Read the current profile or revoke and clear the current session. |
| `GET /tasks`, `POST /tasks` | List up to 100 tasks per page or create one. Filters include `category`, `priority`, `status` and numeric `offset`. |
| `GET /tasks/:id`, `PATCH /tasks/:id`, `DELETE /tasks/:id` | Read, edit or permanently delete an owned task. |
| `GET /routine`, `POST /routine` | Read or replace availability and commitments. |
| `POST /tasks/:id/reschedule` | Set a work date with `{"date":"YYYY-MM-DD"}` in the routine time zone. The original deadline stays unchanged. |
| `GET /plan/advice` | Preview local capacity issues and recovery proposals without writing slots. |
| `POST /tasks/:id/split` | Confirm the original total and first part in minutes using `{"total":180,"minutes":120}`. |
| `GET /estimates` | Return category adjustment factors and sample counts for the current account. |
| `POST /missions/:id/extend` | Replan around an active session using `{"minutes":15}`. Accepts 5, 15 or 30. |
| `POST /plan` | Build a schedule. Send `{"ai":false}` for local ranking or `{"ai":true}` to request Gemini. |
| `POST /missions/start` | Start an open task using its `taskId`. |
| `GET /missions/active`, `GET /missions/history` | Current mission and the five most recent completed missions. |
| `PATCH /missions/:id/complete`, `PATCH /missions/:id/interrupt` | Finish or interrupt the active mission. `focusTime` is measured in seconds and capped by elapsed time. The client reports `focusIntegrity` from 0 to 100. Both actions accept optional `appendNotes` text. Notes are appended atomically with a blank line between entries. Exceeding 4,000 combined characters returns HTTP 400 and leaves the mission active. Completion awards the rounded product of the priority reward and integrity divided by 100, independent of duration. |
| `GET /users/stats`, `GET /analytics`, `GET /achievements` | Read progress for the signed-in account. |
| `POST /achievements/:badgeId/unlock` | Claim a qualifying badge. Returns `data.created` for the first claim, false on repeat, or HTTP 409 if unavailable. |

Private endpoints require a valid session. Common responses include `400` for invalid input, `401` for missing or expired authentication, `403` for blocked origins or missing write headers, `404` for missing or inaccessible records, `409` for conflicts and `429` for throttling. The JSON body limit is 32 KB.

## Existing database upgrade

### Choose the right path

| Database state | Action |
|---|---|
| Empty database | Run `prisma migrate deploy` to apply all migrations in order. |
| Existing tables match the old schema, no migration history | Verify the match, record `0001_baseline` as applied once, then deploy all pending migrations. |
| Baseline already recorded | Review pending migrations and deploy only those still pending. |
| All migrations recorded and schema verified | No migration is needed. Generate the client and verify the application. |
| Unknown schema, mismatched history or failed migration | Stop and reconcile the discrepancy on an isolated copy before changing the target. |

### What changes

[0005_fixed_dates](backend/prisma/migrations/0005_fixed_dates/migration.sql) separates user-selected work dates from flexible placements. Existing planned dates are treated as fixed during the upgrade.

[0004_task_slots](backend/prisma/migrations/0004_task_slots/migration.sql) adds work dates and slots. Earlier browser-only plans are not imported. Rebuild the plan after upgrading. A past deadline without a work date, a past work date or an expired block requires explicit rescheduling before the planner can include the task.

[0003_achievement_unlocks](backend/prisma/migrations/0003_achievement_unlocks/migration.sql) adds the claim table. For a database already on `0002_secure`, deploy the pending migration and regenerate Prisma Client before starting the updated API. The legacy credential conversion below applies to upgrades from before `0002_secure`.


0001_baseline (`backend/prisma/migrations/0001_baseline/migration.sql`) describes the original tables and constraints. On an existing matching database, recording it as applied tells Prisma those tables already exist. See [Prisma's baselining guide](https://www.prisma.io/docs/orm/prisma-migrate/workflows/baselining).

0002_secure (`backend/prisma/migrations/0002_secure/migration.sql`) runs inside a PostgreSQL transaction.

| Area | Effect on existing data |
|---|---|
| Credentials | Drops `User.password`. Adds nullable `passwordHash`, `resetHash` and `resetUntil`. Existing credentials are discarded. Old passwords are never copied into the hash field. |
| User identity | Trims and lowercases email addresses. Duplicate normalized emails block the migration. Account IDs remain unchanged. |
| Sessions | Adds an initially empty `Session` table linked to users. Old browser identity values cannot sign anyone in. |
| Ownership | Requires each mission's task and user to match the same task record. Inconsistent ownership blocks the migration. |
| Active missions | Keeps the newest active mission for each user by creation time, using ID to break ties. Marks older active missions interrupted. A partial unique index prevents duplicates. |
| Historical analytics | Adds `Task.completedAt` and uses `updatedAt` for previously completed tasks. This is an estimate because older records lack a dedicated completion timestamp. |
| Other records | Retains tasks, routine settings, commitments, mission resources, XP and streak values. It does not reconstruct lost data or reverse previous duplicate XP awards. |

### Preflight and rehearsal

1. Restrict public access and stop writes before the final backup. Preserve relevant access logs. Create an encrypted, access-controlled backup and prove it can be restored in isolation. Historical backups may contain plaintext passwords.
2. Verify the target database, schema and migration history. Run `npx prisma migrate status` from `backend/` and compare the original tables, indexes and constraints with the baseline. Migration status alone cannot establish schema equivalence.
3. Run these read-only checks against the restored legacy copy, then repeat on the verified target before cutover. They return counts without printing personal information.

```sql
SELECT COUNT(*) AS duplicate_email_groups
FROM (
  SELECT lower(trim(email))
  FROM "User"
  GROUP BY lower(trim(email))
  HAVING COUNT(*) > 1
) AS duplicates;

SELECT COUNT(*) AS inconsistent_missions
FROM "Mission" m
LEFT JOIN "Task" t ON t.id = m."taskId"
WHERE t.id IS NULL OR t."userId" <> m."userId";

SELECT COALESCE(SUM(active_count - 1), 0) AS missions_to_interrupt
FROM (
  SELECT COUNT(*) AS active_count
  FROM "Mission"
  WHERE status = 'ACTIVE'
  GROUP BY "userId"
  HAVING COUNT(*) > 1
) AS duplicates;
```

The first two counts must be zero. Investigate ownership or identity discrepancies before changing records. Review the third count to understand which sessions will be interrupted. Confirm that users have a verified way to obtain recovery codes.

### Apply and verify

Rehearse these steps on the restored copy first. Run commands from `backend/`. Only for a verified legacy database with matching tables and **no prior migration history**, record the baseline once.

```sh
npx prisma migrate resolve --applied 0001_baseline
```

Apply pending migrations and check the result.

```sh
npx prisma migrate deploy
npx prisma migrate status
npm run generate
```

Deploy the matching API and frontend together. Compare before-and-after row counts for users, tasks, routines, commitments and missions. Verify that the password column is gone, the ownership constraint and `one_active_mission` index exist, and no user has multiple active missions. Test recovery, sign-in, isolation between two synthetic accounts, mission completion and logout before restoring public access.

**If migration fails**, keep writes stopped. Check the actual schema and Prisma migration status before retrying. The SQL transaction can roll back while Prisma still records a failed attempt. Follow [Prisma's failed migration guidance](https://www.prisma.io/docs/orm/prisma-migrate/workflows/patching-and-hotfixing). Never mark an incomplete migration successful or run `migrate reset` against data you need to keep. After a committed upgrade, reverting the application code alone cannot recover the discarded password column. If restoration is necessary, restore the protected backup into isolation and reconcile any newer writes. Keep the legacy API offline.

### Account recovery

Set `VITE_RECOVERY_CONTACT` in the frontend build to display your public support instructions on `/reset`. Without it, users are directed to whoever set up the workspace.

An operator must verify the person's identity independently before issuing a code. From `backend/` in a private interactive terminal, substitute the verified account email.

```sh
node src/reset.js account@example.org
```

Deliver the code privately to the verified owner. The user visits `/reset` and sets a new password within 15 minutes, then signs in. Issuing another code replaces the previous one. A successful reset invalidates all existing sessions. There is no automated email delivery. Keep codes out of shared logs and support tickets.

## Testing

Run from the repository root.

```sh
npm run lint
npm run build
npm test
```

The lint script checks backend JavaScript, frontend TypeScript and React components, then runs the frontend type checker. The build type-checks and creates `frontend/dist/`. The root test script runs backend and frontend tests. Use `npm --prefix backend test` for the backend alone.

**The PostgreSQL integration suite is skipped unless `TEST_DATABASE_URL` is exported.** Use a separate, disposable local database. The suite creates and removes synthetic accounts and can clean up expired sessions. Never use a shared database for these tests.

```sh
createdb deadline_zero_test
export TEST_DATABASE_URL=postgresql://localhost:5432/deadline_zero_test
(cd backend && DATABASE_URL="$TEST_DATABASE_URL" npx prisma migrate deploy)
npm test
```

Check the test summary for skipped tests. To run one file from the project root, use `node --test backend/test/tasks.test.js`.

Backend tests cover authentication and recovery, account isolation, task pagination and completion, mission concurrency and history, achievements, routine conflicts, scheduling scores and daylight saving changes. The AI ranking tests simulate Gemini responses to check consent, data minimization, invalid rankings and rate limits without contacting Gemini.

Run `npm audit` separately in the root, backend and frontend directories.

## Deployment

### Render with one public URL

Use a Node web service with the repository root as its working directory. This keeps browser requests to `/api` on the same origin as the site. The existing API-only configuration still works when `SERVE_WEB` is unset.

| Setting | Value |
| --- | --- |
| Build | `npm ci --prefix backend --include=dev && npm --prefix backend run generate && npm ci --prefix frontend --include=dev && npm --prefix frontend run lint && npm --prefix frontend run build` |
| Start | `npm --prefix backend start` |
| Health check | `/health` |
| Environment | `NODE_ENV=production`, `SERVE_WEB=true`, `VITE_API_URL=/api` |
| Site | Set `APP_ORIGIN` to the exact public HTTPS origin with no trailing slash. Use that URL in the browser. |
| Database | Set the secret `DATABASE_URL` in the service. Apply pending migrations following the upgrade instructions before launching. |

If sign-in fails, check the HTTP statuses without sharing passwords or cookies. A 401 from `POST /api/auth/login` indicates rejected credentials. An account that predates migration 0002 may require [account recovery](#account-recovery). A successful signup or login followed by a 401 from `GET /api/auth/me` indicates a missing or invalid session. Verify the web origin, API path and cookie settings. A 403 on the submission points to the request origin or required header.

### Other deployment options

- Build the frontend with its intended public API path. Serve `frontend/dist/` over HTTPS. Route `/api/*` to Express before applying the [SPA fallback](frontend/public/_redirects) to client routes. This lets users refresh a page such as `/dashboard`.
- Install backend dependencies, generate Prisma Client and run `npm --prefix backend start`. Keep Prisma CLI tooling available for migrations and generation. Set `NODE_ENV=production` and the exact HTTPS `APP_ORIGIN`. Prefer a single HTTPS origin for both services. Cross-site deployments need additional cookie and CSRF design.
- For Supabase session pooler hosts ending in `.pooler.supabase.com`, the API adapter (`backend/src/config/pooler.js`) and Prisma CLI configuration (`backend/prisma.config.ts`) both read `DATABASE_URL` and verify TLS using the bundled public CA (`backend/src/config/supabase-root-2021.crt`). Include these files in the deployment. Prisma 6 may warn that the schema URL is ignored because the adapter supplies the connection. Review [Supabase TLS guidance](https://supabase.com/docs/guides/platform/ssl-enforcement) when rotating the CA or changing providers. The bundled certificate expires April 26, 2031.
- Keep database privileges narrow. For remote Prisma CLI connections set `sslmode=require` and `sslaccept=strict` in the connection string. Supply the provider CA when required. The application enforces verified TLS for remote or production connections. See [Prisma PostgreSQL configuration](https://www.prisma.io/docs/orm/v6/overview/databases/postgresql).
- Current limits are process-local. The API allows 180 requests per minute per IP, signup/login/reset share 15 attempts per 15 minutes per IP, and explicit plan builds allow six requests per minute per account. Configure trusted proxy boundaries and shared enforcement for multiple instances. Budget memory for up to three concurrent scrypt operations per process.
- Set provider spending limits before enabling Gemini. Monitor API errors, authentication failures and database health. Exclude credentials, cookies, reset codes and private task contents from logs. Keep backup access restricted and rehearse restoration regularly.

## Troubleshooting

| Symptom | Check |
|---|---|
| Missing tables or columns after startup | Verify the target and migration status. Regenerate Prisma Client after schema changes. |
| Login succeeds but the dashboard redirects | Check the cookie, HTTPS, hostnames and API path. Mixing `localhost` and `127.0.0.1` as browser-facing hosts can break the session. |
| Writes return 403 | Verify the exact origin and the `X-Deadline-Zero` header. The bundled Axios client supplies it. |
| Planner has no sessions | Check open tasks, estimates, time zone, working hours and commitments. Review later dates, missed tasks and the largest free block before the deadline. Confirm a work date for missed tasks. |
| Local ranking appears after selecting Gemini | Verify both server-side Gemini variables, provider availability and quotas. Local scheduling remains available. |
| Integration tests are skipped | Export `TEST_DATABASE_URL` in the same shell that runs tests and migrate that database first. |
