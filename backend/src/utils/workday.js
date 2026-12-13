// Use calendar dates in the routine's time zone, including across DST changes.
export function dateKey(date, timeZone = "UTC") {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export function dayGap(later, earlier, zone) {
  return (
    (Date.parse(dateKey(later, zone)) - Date.parse(dateKey(earlier, zone))) /
    86400000
  );
}
export function activityDays(today, zone, rows) {
  const formatter = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const counts = new Map();
  for (const { completedAt } of rows) {
    const key = formatter.format(completedAt);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return Array.from({ length: 30 }, (_, i) => {
    const date = new Date(today.getTime() - (29 - i) * 86400000).toISOString();
    return { date, count: counts.get(date.slice(0, 10)) || 0 };
  });
}
