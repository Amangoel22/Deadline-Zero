<div align="center">
  <img src="frontend/public/favicon.svg" width="64" alt="">
  <h1>Deadline Zero</h1>
  <p><strong>What should I work on next, and when can I fit it in?</strong></p>
  <p><a href="#how-it-works">How it works</a> · <a href="#progress-and-achievements">Achievements</a> · <a href="TECHNICAL.md#quick-start">Run locally</a> · <a href="TECHNICAL.md">Technical guide</a></p>
</div>

Deadline Zero turns open tasks into a plan for the time you have left today. It works around classes, meetings and other recurring commitments, recommends a task to start, and gives you a focused workspace to finish it.

![Dashboard recommending Submit design portfolio, with a timed schedule and upcoming deadlines](docs/screenshots/dashboard.png)

## How it works

### 1. Give the planner your real schedule

Set your time zone, waking hours and preferred work window. Add fixed commitments on the days they repeat. Then enter tasks with an estimated duration, priority and optional deadline. The calendar shows what is due, and the dashboard shows when you can work on it.

### 2. Build today's plan

Imagine you have 45 minutes before class, a two-hour portfolio submission and a 30-minute reading assignment. The planner reserves class time and looks for a continuous two-hour slot for the portfolio. If the portfolio cannot fit anywhere today, it stays open and the shorter assignment can still make the plan.

The default ranking weighs priority, deadline proximity and duration. You can opt into Gemini to reorder tasks. The scheduler still enforces your availability, and the default ranking works without an AI key.

**Missed a task?** The dashboard keeps it out of future plans until you choose **Reschedule** and confirm a work date. The original deadline stays visible. Build a plan on the chosen day to find a time.

### 3. Start a mission

Start the recommended task or pick another in Mission Center. Choose your work resources, start the timer and keep notes beside the countdown.

![Active portfolio mission with countdown, focus passes, work resources, notes and recharge controls](docs/screenshots/focus.png)

Switching tabs pauses the timer. When you return, you can confirm you were working, report a distraction or use a focus pass. The app measures time away and relies on your answer. It cannot see what you did in the other tab.

Finish the mission to complete the task and earn XP. A high-priority mission starts at 70 XP. At 96% integrity it earns 67 XP. Ending a mission early without completing it leaves the task open.

## Progress and achievements

Analytics shows today's completed tasks, recent missions, focus time and a 30-day activity calendar. Each of the 15 achievements shows its requirement and current progress.

![Achievement cards showing progress, a claimed First Task badge and a 100 XP badge ready to unlock](docs/screenshots/achievements.png)

When you reach a milestone, follow the notification to **Analytics → Achievements** and select **Unlock**. Claimed badges stay in your collection even if a streak ends.

<p align="center">
  <img src="docs/screenshots/unlock.png" width="720" alt="First Task achievement celebration">
</p>

## Run it locally

You'll need Node.js 24+, npm and PostgreSQL. Follow the [quick start](TECHNICAL.md#quick-start) to install dependencies, initialize an empty database and launch the app. For an existing installation, read the [upgrade guide](TECHNICAL.md#existing-database-upgrade) first.

| Layer | Built with |
| --- | --- |
| Web app | React, TypeScript, Vite, Tailwind CSS, Motion |
| API | Node.js, Express, Zod |
| Storage | PostgreSQL, Prisma |

[Architecture](TECHNICAL.md#architecture) · [API reference](TECHNICAL.md#api) · [Testing](TECHNICAL.md#testing) · [Deployment](TECHNICAL.md#deployment)

*Screenshots use a fictional demo account and sample tasks.*
