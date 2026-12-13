<div align="center">
  <img src="frontend/public/favicon.svg" width="64" alt="">
  <h1>Deadline Zero</h1>
  <p><strong>What should I work on next, and when can I fit it in?</strong></p>
  <p><a href="#how-it-works">How it works</a> · <a href="#progress-and-achievements">Achievements</a> · <a href="TECHNICAL.md#quick-start">Run locally</a> · <a href="TECHNICAL.md">Technical guide</a></p>
</div>

Deadline Zero turns open tasks into a seven-day plan starting with the time you have left today. It works around classes, meetings and other recurring commitments, recommends a task to start, and gives you a focused workspace to finish it.

## How it works

### 1. Give the planner your real schedule

Set your time zone and waking hours. Select **Set separate work hours** if you want a shorter workday. Add fixed commitments on the days they repeat. After changing hours in Settings, rebuild your plan on the dashboard.

Give each task an estimate and a priority. Leave the deadline blank unless the task has a due date. Creating a task from Calendar fills in the selected deadline. To choose when you’ll work on it, use **Choose work date** or **Reschedule** in Tasks.

**Scheduled today** shows booked sessions in time order. **Due today** and **Due later** use the deadline. In Calendar, a bar marks scheduled work and a dot marks a deadline. Select a day to see both lists.

### 2. See what fits this week

Once you save a routine, adding a task updates your schedule automatically. The planner looks at today and the next six days. It handles dates you explicitly chose first, then considers earlier deadlines before later ones. For equal deadlines, priority, urgency and estimated duration help decide the order.

Imagine you have 45 minutes before class, a two-hour portfolio submission and a 30-minute reading assignment. The planner reserves class time and looks for a continuous two-hour slot for the portfolio. If the portfolio cannot fit anywhere today, it stays open and the shorter assignment can still make the plan.

If a deadline looks tight, the dashboard shows the largest available block. You can revise your estimate, adjust your hours or accept a suggested split into two separate tasks. You can opt into Gemini to reorder tasks. The scheduler still enforces your availability, and the default ranking works without an AI key.

**Missed a task?** The dashboard keeps it out of future plans until you choose **Reschedule** and confirm a work date. The original deadline stays visible. The app suggests a recovery slot when one fits. You confirm the day, and the planner finds a time.

### 3. Start a mission

When a commitment starts within 15 minutes, the dashboard suggests a short task that fits or a break. Start the recommended task or pick another in Mission Center. Mission Center lists today’s remaining sessions in time order. Expand **Mission resources** to customize the list, or select **Begin Mission** right away.

Switching tabs pauses the timer. When you return, you can confirm you were working, report a distraction or use a focus pass. The app measures time away and relies on your answer. It cannot see what you did in the other tab.

When the timer ends, you can request 5, 15 or 30 extra minutes. The planner checks for conflicts with commitments and adjusts remaining work. Finishing a mission updates the plan and shows a next step.

Choose **End session** to review focus time. Select **Append quick notes to this task** to keep your notes. Otherwise they disappear when the session ends.

- **End session, keep task open** records focus time so you can return to the task later.
- **Mark task complete** closes the task and awards XP based on priority and integrity, even if you finish early. A high-priority mission starts at 70 XP. At 96% integrity it earns 67 XP.

## Progress and achievements

If you repeatedly underestimate tasks in one category, the task editor can suggest a longer duration based on your recent focus sessions. You decide whether to use it.

Analytics shows today's completed tasks, recent missions, focus time and a 30-day activity calendar. Each of the 15 achievements shows its requirement and current progress.

When you reach a milestone, follow the notification to **Analytics → Achievements** and select **Unlock**. Claimed badges stay in your collection even if a streak ends.

## Run it locally

You'll need Node.js 24+, npm and PostgreSQL. Follow the [quick start](TECHNICAL.md#quick-start) to install dependencies, initialize an empty database and launch the app. For an existing installation, read the [upgrade guide](TECHNICAL.md#existing-database-upgrade) first.

| Layer | Built with |
| --- | --- |
| Web app | React, TypeScript, Vite, Tailwind CSS, Motion |
| API | Node.js, Express, Zod |
| Storage | PostgreSQL, Prisma |

[Architecture](TECHNICAL.md#architecture) · [API reference](TECHNICAL.md#api) · [Testing](TECHNICAL.md#testing) · [Deployment](TECHNICAL.md#deployment)
