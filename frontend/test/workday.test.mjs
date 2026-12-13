import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dayKey,
  dueLabel,
  freeMinutes,
  daySchedule,
  scheduledOn,
} from "../src/utils/workday.ts";
const routine = {
  wakeTime: "07:00",
  sleepTime: "23:00",
  timezone: "Asia/Kolkata",
  commitments: [
    { startTime: "09:00", endTime: "17:00", daysOfWeek: [1] },
    { startTime: "10:00", endTime: "11:00", daysOfWeek: [1] },
    { startTime: "18:00", endTime: "19:00", daysOfWeek: [2] },
  ],
};
test("date-only deadlines survive local midnight and month boundaries", () => {
  const now = new Date("2026-12-12T20:00:00Z");
  const today = dayKey(now, "Asia/Kolkata");
  assert.equal(today, "2026-12-13");
  assert.equal(dayKey(now, "America/Los_Angeles"), "2026-12-12");
  assert.equal(dueLabel("2026-12-13T00:00:00Z", today), "Today");
  assert.equal(dueLabel("2027-01-01", "2026-12-31"), "Tomorrow");
  assert.equal(dueLabel("", today), "No deadline");
  assert.match(dueLabel("2026-12-12", today), /Overdue/);
});
test("only count remaining free minutes, excluding overlapping and off-day events once", () => {
  for (const [time, expected] of [
    ["01:30", 480],
    ["11:00", 360],
    ["18:00", 300],
    ["23:15", 0],
  ]) {
    assert.equal(
      freeMinutes(routine, new Date("2026-12-14T" + time + ":00+05:30")),
      expected,
    );
  }
});

test("work dates are independent of deadlines and elapsed sessions leave the recommendation queue", () => {
  const day = "2026-12-13";
  const morning = {
    plannedFor: day,
    slotStart: "09:00",
    slotEnd: "10:00",
    deadline: "2026-12-18",
    status: "pending",
  };
  const noon = {
    ...morning,
    deadline: "",
    slotStart: "12:00",
    slotEnd: "13:00",
  };
  const tasks = [
    noon,
    { ...morning, plannedFor: "2026-12-14", deadline: day },
    { ...noon, status: "completed" },
    morning,
    { ...noon, slotEnd: null },
  ];
  assert.equal(scheduledOn(morning, day), true);
  assert.equal(scheduledOn(morning, morning.deadline), false);
  assert.deepEqual(daySchedule(tasks, day), [morning, noon]);
  assert.deepEqual(daySchedule(tasks, day, "10:00"), [noon]);
  assert.deepEqual(daySchedule(tasks, day, "13:00"), []);
});
