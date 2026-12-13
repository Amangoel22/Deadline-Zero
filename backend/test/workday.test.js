import test from "node:test";
import assert from "node:assert/strict";
import { activityDays, dayGap, dateKey } from "../src/utils/workday.js";
test("daily activity and streaks use local midnight", () => {
  const zone = "Asia/Kolkata";
  const now = new Date("2026-12-12T18:32:00Z");
  const before = new Date("2026-12-12T18:28:00Z");
  assert.equal(dayGap(now, before, zone), 1);
  const days = activityDays(
    new Date(dateKey(now, zone)),
    zone,
    [before, now, now].map((completedAt) => ({ completedAt })),
  );
  assert.equal(days.length, 30);
  assert.deepEqual(
    days.slice(-2).map((d) => d.count),
    [1, 2],
  );
});
test("a short spring day counts as one day", () => {
  assert.equal(
    dayGap(
      new Date("2026-03-09T04:30Z"),
      new Date("2026-03-08T05:30Z"),
      "America/New_York",
    ),
    1,
  );
});
