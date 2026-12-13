<div align="center">
  <img src="frontend/public/favicon.svg" width="64" alt="">
  <h1>Deadline Zero</h1>
  <p><strong>What should I work on next, and when can I fit it in?</strong></p>
  <p><a href="https://frontend-6p1e.onrender.com/"><strong>Open the live app ↗</strong></a> · <a href="#how-planning-works">How planning works</a> · <a href="#run-locally">Run locally</a> · <a href="TECHNICAL.md">Technical guide</a></p>
  <p><code>React 19</code> <code>TypeScript</code> <code>Node.js</code> <code>Express 5</code> <code>Prisma 6</code> <code>PostgreSQL</code></p>
</div>

Deadline Zero turns your tasks, deadlines and recurring commitments into a seven-day schedule. It finds time for focused work, warns you when a deadline looks tight and helps you decide what to do when the day changes.

![Dashboard recommending a 30-minute reading task before class, with the portfolio scheduled for 11:45](docs/screenshots/dashboard.png)

**Try it without signing up.** On the [live homepage](https://frontend-6p1e.onrender.com/), switch between **Daily plan**, **Tasks** and **Analytics** to explore the workspace with sample data.

## A morning with Deadline Zero

In the demo above, it’s 9:48 and class starts at 10:45. A portfolio submission due today needs two hours, and tomorrow’s reading needs 30 minutes. Which one should you start?

| Time | Your plan | Why it fits |
| --- | --- | --- |
| 9:48–10:18 | Read the assigned chapter | The reading fits before class. |
| 10:18–10:38 | Organize research files | A 20-minute task fits, leaving seven minutes before class. |
| 10:45–11:45 | Attend class | A recurring commitment keeps this hour free of tasks. |
| 11:45–13:45 | Finish the portfolio | The earliest uninterrupted two-hour block goes to the nearer deadline. |

**The portfolio gets first choice of time. The reading gets done first.** That distinction between priority and availability drives the planner.

## The workspace

| Screen | What you can do |
| --- | --- |
| **Dashboard** | See your next session, today’s timeline, later work dates and tasks that need attention. |
| **Tasks** | Capture estimates, priorities and notes. Filter by what’s scheduled today or what’s due today. |
| **Calendar** | See work blocks and deadlines separately. A bar marks scheduled work and a dot marks a deadline. |
| **Mission Center** | Start a focused session, choose resources, take a break and save notes back to the task. |
| **Analytics** | Review completed tasks, focus time, recent missions, a 30-day activity calendar and 15 achievements. |
| **Settings** | Set your time zone, waking hours, preferred work hours and recurring commitments. |

## How planning works

1. **Find free time.** The planner checks the rest of today and the next six days. It removes classes, meetings and other fixed commitments from your working hours.
2. **Order the tasks.** Tasks with a work date you chose get first choice on that day. The default planner then considers earlier deadlines first, using priority, urgency and estimated duration to break ties.
3. **Find a continuous block.** Each task gets the earliest available gap that fits. Shorter gaps stay available for other tasks. Adding a task triggers a fresh planning attempt. After changing your working hours, rebuild the plan from the dashboard.
4. **Show what needs a decision.** If a three-hour task has only a two-hour gap, you can split it into two separate tasks, change the estimate or adjust your hours. The planner shows the trade-off and waits for your choice.

> **A deadline and a work date mean different things.** A report can be due Friday and scheduled for Wednesday. If you miss Wednesday’s session, Deadline Zero suggests a recovery slot when one fits. You choose **Reschedule** and confirm a day before the task reenters the plan. Friday’s deadline stays visible.

### Where AI fits

The app works without an AI key. On a manual rebuild, you can ask Gemini to reorder eligible tasks. It receives temporary task numbers, priorities, estimates and time remaining until deadlines. Task titles, notes and routine details stay out of that request. The scheduler still enforces availability and falls back to local ranking if Gemini is unavailable.

## From focus to feedback

Choose **Begin Mission** to start the timer. Switching tabs pauses it. When you return, you can confirm you were working, report a distraction or use a focus pass. The app measures time away and relies on your answer. It cannot see the other tab’s contents.

![Reading mission with the focus timer, integrity score, resources and quick notes](docs/screenshots/focus.png)

- **Need more time?** Request 5, 15 or 30 extra minutes. The planner checks for commitment conflicts and adjusts the remaining work.
- **Stopping midway?** End the session and keep the task open. You can append quick notes to the task before leaving.
- **Finished?** Mark the task complete to update the plan, see the next recommendation and earn XP. A high-priority mission at 96% integrity earns 67 XP out of 70.

Over time, the task editor compares recorded focus time with your estimates for similar work. If you regularly underestimate a category, it suggests a longer duration that you can accept or ignore. In **Analytics → Achievements**, select **Unlock** to claim a milestone. Claimed badges stay in your collection even if a streak ends.

![First Task unlocked, with 70 XP earned and progress toward the next badges](docs/screenshots/achievements.png)

*All screenshots use a fictional demo account.*

## Inside the project

| Area | Where to look |
| --- | --- |
| Web interface | [React pages](frontend/src/pages) and [components](frontend/src/components) built with TypeScript, Vite, Tailwind CSS and Motion |
| Planning | [Task scoring](backend/src/utils/decisionEngine.js), [ranking and replanning](backend/src/services/plan.service.js) and [weekly time blocks](backend/src/services/week.js) |
| Focus and rewards | [Mission timer](frontend/src/components/mission/MissionMode.tsx), [completion and XP](backend/src/services/mission.service.js) and [achievement rules](backend/src/services/achievement.service.js) |
| API and storage | [Express routes](backend/src/routes), [Prisma schema](backend/prisma/schema.prisma) and [PostgreSQL migrations](backend/prisma/migrations) |

## Run locally

You’ll need **Node.js 24+**, npm and PostgreSQL. Follow the [quick start](TECHNICAL.md#quick-start) to install dependencies, configure the database and launch the web app and API. If you already have a database, read the [upgrade guide](TECHNICAL.md#existing-database-upgrade) first.

After setup, run these checks from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run lint` | Check code quality and frontend types. |
| `npm test` | Run backend and frontend tests. [Database tests](TECHNICAL.md#testing) require a separate migrated test database. |
| `npm run build` | Type-check and build the production frontend. |

[Architecture](TECHNICAL.md#architecture) · [API reference](TECHNICAL.md#api) · [Deploy on Render](TECHNICAL.md#render-with-one-public-url) · [Troubleshooting](TECHNICAL.md#troubleshooting)
