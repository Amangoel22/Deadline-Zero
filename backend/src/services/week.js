const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const fmt = (n) =>
  [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, "0")).join(":");
export const plusDays = (day, i) =>
  new Date(Date.parse(day) + i * 86400000).toISOString().slice(0, 10);
export const due = (t) => t.deadline?.toISOString().slice(0, 10);
export function missed(t, { today, clock }) {
  return t.plannedFor
    ? t.plannedFor < today ||
        (t.plannedFor === today && !!t.slotEnd && t.slotEnd <= clock)
    : !!due(t) && due(t) < today;
}
export function canExtend(r, { today, clock }, minutes) {
  const start = min(clock);
  const day = new Date(today).getUTCDay();
  return (
    start + minutes <= 1440 &&
    !r.commitments.some(
      (c) =>
        c.daysOfWeek.includes(day) &&
        min(c.startTime) < start + minutes &&
        min(c.endTime) > start,
    )
  );
}
export function windowsFor(r, date, earliest) {
  const wake = min(r.wakeTime);
  let start = Math.max(wake, min(r.preferredWorkStart || r.wakeTime), earliest);
  const end = Math.min(
    ...[r.sleepTime, r.preferredWorkEnd || r.sleepTime]
      .map(min)
      .map((n) => (n <= wake ? 1440 : n)),
  );
  const weekday = new Date(date).getUTCDay();
  const windows = [];
  for (const b of r.commitments
    .filter((c) => c.daysOfWeek.includes(weekday))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))) {
    const stop = Math.min(end, min(b.startTime));
    if (stop > start) windows.push([start, stop]);
    start = Math.max(start, min(b.endTime));
  }
  if (start < end) windows.push([start, end]);
  return windows;
}
// Place fixed dates first, then fill remaining gaps in ranking order.
export function week(tasks, r, time, reserve = 0, horizon = 7) {
  const days = Array.from({ length: horizon }, (_, i) => {
    const date = plusDays(time.today, i);
    return {
      date,
      gaps: windowsFor(r, date, i ? 0 : min(time.clock) + reserve),
    };
  });
  const events = [],
    issues = [],
    recovery = [];
  const place = (t, preview = false) => {
    const length = t.estimatedDuration ?? 30;
    const pinned = !preview && t.fixedDate && t.plannedFor;
    let largest = 0;
    for (const { date, gaps } of days) {
      if (pinned && date !== pinned) continue;
      if (!preview && !pinned && due(t) && date > due(t)) break;
      for (const gap of gaps) {
        const size = gap[1] - gap[0];
        largest = Math.max(largest, size);
        if (size < length) continue;
        if (!preview && !pinned && date !== time.today) {
          const remaining = Math.max(0, ...days[0].gaps.map(([a, b]) => b - a));
          if (remaining >= 5 && remaining < length)
            issues.push({ taskId: t.id, largest: remaining, partial: true });
        }
        const slot = {
          date,
          startTime: fmt(gap[0]),
          endTime: fmt(gap[0] + length),
          type: "focus",
          title: t.title,
          taskId: t.id,
        };
        gap[0] += length;
        (preview ? recovery : events).push(slot);
        return;
      }
    }
    if (!preview) issues.push({ taskId: t.id, largest });
  };
  const open = tasks.filter((t) =>
    ["PENDING", "IN_PROGRESS"].includes(t.status),
  );
  const ready = open.filter((t) => !missed(t, time));
  for (const t of ready.sort(
    (a, b) => Number(!!b.fixedDate) - Number(!!a.fixedDate),
  ))
    place(t);
  for (const t of open.filter((t) => missed(t, time))) place(t, true);
  events.sort((a, b) =>
    (a.date + a.startTime).localeCompare(b.date + b.startTime),
  );
  return { events, issues, recovery };
}
