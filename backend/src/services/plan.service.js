import { dateKey } from "../utils/workday.js";
import db from "../config/prisma.js";
import { calculateDecision } from "../utils/decisionEngine.js";
import { z } from "zod";
import { week, missed, due, plusDays, canExtend } from "./week.js";
export function planningClock(timezone, now = new Date()) {
  return {
    today: dateKey(now, timezone),
    clock: now
      .toLocaleTimeString("en-GB", { timeZone: timezone, hourCycle: "h23" })
      .slice(0, 5),
  };
}

export function schedule(tasks, routine, now = new Date()) {
  return week(
    tasks.map((t) => ({ ...t, fixedDate: !!t.plannedFor })),
    routine,
    planningClock(routine.timezone, now),
    0,
    1,
  ).events;
}
async function reorder(tasks) {
  const model = process.env.GEMINI_MODEL;
  if (!process.env.GEMINI_API_KEY || !model || !/^[a-z0-9.-]+$/.test(model))
    throw Error();
  const entries = tasks.map(
    ({ priority, estimatedDuration, deadline }, index) => ({
      index,
      priority,
      estimatedDuration,
      hoursLeft: deadline ? Math.ceil((deadline - Date.now()) / 3600000) : null,
    }),
  );
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      model +
      ":generateContent",
    {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text:
                  "Rank by urgency and impact. Return only a JSON array containing each index once. " +
                  JSON.stringify(entries),
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          maxOutputTokens: 1500,
        },
      }),
    },
  );
  if (!response.ok) throw Error();
  const data = await response.json();
  const order = z
    .array(
      z
        .number()
        .int()
        .min(0)
        .max(tasks.length - 1),
    )
    .length(tasks.length)
    .parse(JSON.parse(data.candidates[0].content.parts[0].text));
  if (new Set(order).size !== tasks.length) throw Error();
  return order.map((i) => tasks[i]);
}
export async function plan(
  userId,
  ai = false,
  { preview = false, reserve = 0 } = {},
) {
  const routine = await db.routine.findUniqueOrThrow({
    where: { userId },
    include: { commitments: true },
  });
  const time = planningClock(routine.timezone);
  if (reserve && !canExtend(routine, time, reserve))
    throw Object.assign(new Error("Commitment conflict"), { status: 400 });
  const active = await db.mission.findFirst({
    where: { userId, status: "ACTIVE" },
    include: { task: true },
  });
  if (active && !reserve)
    reserve = Math.max(
      1,
      (active.task.estimatedDuration ?? 30) -
        Math.floor((Date.now() - active.startedAt) / 60000),
    );
  const rows = await db.task.findMany({
    where: {
      userId,
      status: { in: ["PENDING", "IN_PROGRESS"] },
      missions: { none: { status: "ACTIVE" } },
    },
    select: {
      id: true,
      title: true,
      estimatedDuration: true,
      deadline: true,
      priority: true,
      status: true,
      plannedFor: true,
      fixedDate: true,
      slotStart: true,
      planMode: true,
      slotEnd: true,
      updatedAt: true,
    },
    orderBy: [{ deadline: "asc" }, { priority: "desc" }, { id: "asc" }],
  });
  const score = (t) => calculateDecision(t, routine);
  const late = rows.filter((t) => missed(t, time));
  const end = plusDays(time.today, 6);
  let tasks = rows.filter(
    (t) =>
      !missed(t, time) &&
      (!t.fixedDate || !t.plannedFor || t.plannedFor <= end),
  );
  tasks.sort(
    (a, b) =>
      (due(a) || "z").localeCompare(due(b) || "z") ||
      score(b).score - score(a).score,
  );
  let mode = "local";
  if (ai && tasks.length) {
    try {
      if (tasks.length > 100) throw Error();
      tasks = await reorder(tasks);
      mode = "ai";
    } catch {
      mode = "fallback";
    }
  }
  const current = planningClock(routine.timezone);
  if (current.today !== time.today)
    throw Object.assign(new Error("Day changed"), { status: 400 });
  const { events, issues, recovery } = week(
    [...tasks, ...late],
    routine,
    current,
    reserve,
  );
  const slots = new Map(events.map((s) => [s.taskId, s]));
  if (preview) return { issues, recovery };
  await db.$transaction(
    tasks
      .filter((t) => {
        if (missed(t, current)) return false;
        const slot = slots.get(t.id);
        if (!slot) return !!t.slotEnd;
        return (
          t.plannedFor !== slot.date ||
          t.slotStart !== slot.startTime ||
          t.slotEnd !== slot.endTime ||
          t.planMode !== mode
        );
      })
      .map((t) => {
        const slot = slots.get(t.id);
        return db.task.update({
          where: { id: t.id, userId, updatedAt: t.updatedAt },
          data: {
            plannedFor: slot?.date ?? (t.fixedDate ? t.plannedFor : null),
            slotStart: slot?.startTime ?? null,
            slotEnd: slot?.endTime ?? null,
            planMode: slot ? mode : null,
          },
        });
      }),
  );
  const schedule = events.filter((s) => s.date === current.today);
  const missionTask = tasks.find((t) => t.id === schedule[0]?.taskId) || null;
  return {
    mode,
    schedule,
    events,
    issues,
    recovery,
    missionTask,
    decision: missionTask ? score(missionTask) : null,
  };
}

// A saved task or completed mission must survive a failed planning request.
export async function autoPlan(userId) {
  try {
    if (
      await db.routine.findUnique({ where: { userId }, select: { id: true } })
    )
      return await plan(userId);
  } catch {
    return { failed: true };
  }
  return null;
}
