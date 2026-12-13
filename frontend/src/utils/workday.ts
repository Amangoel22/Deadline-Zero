import type { Task } from "../context/TaskContext";
import type { Routine } from "../context/RoutineContext";

export function dayKey(date = new Date(), timezone?: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export const localDay = (date: string) =>
  new Date(date.slice(0, 10) + "T12:00:00");
export function dueLabel(date: string, today = dayKey()) {
  if (!date) return "No deadline";
  const key = date.slice(0, 10);
  if (key === today) return "Today";
  const next = localDay(today);
  next.setDate(next.getDate() + 1);
  if (key === dayKey(next)) return "Tomorrow";
  return (
    (key < today ? "Overdue · " : "") +
    localDay(key).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: key.slice(0, 4) !== today.slice(0, 4) ? "numeric" : undefined,
    })
  );
}

const minutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export function freeMinutes(r: Routine, now = new Date()) {
  const day = localDay(dayKey(now, r.timezone)).getDay();
  const clock = now.toLocaleTimeString("en-GB", {
    timeZone: r.timezone,
    hourCycle: "h23",
  });
  const wake = minutes(r.wakeTime);
  let cursor = Math.max(
    wake,
    minutes(clock),
    minutes(r.preferredWorkStart || r.wakeTime),
  );
  const end = Math.min(
    ...[r.sleepTime, r.preferredWorkEnd || r.sleepTime]
      .map(minutes)
      .map((m) => (m <= wake ? 1440 : m)),
  );
  let free = 0;
  for (const block of r.commitments
    .filter((c) => c.daysOfWeek.includes(day))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))) {
    free += Math.max(0, Math.min(end, minutes(block.startTime)) - cursor);
    cursor = Math.max(cursor, minutes(block.endTime));
  }
  return free + Math.max(0, end - cursor);
}

export function scheduledOn(task: Task, date: string) {
  return (
    task.status !== "completed" &&
    task.plannedFor === date &&
    !!task.slotStart &&
    !!task.slotEnd
  );
}

// Calendar shows the entire day. The dashboard and mission picker skip elapsed slots.
export function daySchedule(tasks: Task[], date: string, clock = "") {
  return tasks
    .filter((task) => scheduledOn(task, date) && task.slotEnd > clock)
    .sort((a, b) => a.slotStart.localeCompare(b.slotStart));
}
