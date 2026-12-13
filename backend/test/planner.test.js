import test from "node:test";
import assert from "node:assert/strict";
import { schedule } from "../src/services/plan.service.js";
const routine = {
  timezone: "UTC",
  wakeTime: "11:00",
  sleepTime: "13:00",
  commitments: [{ startTime: "11:15", endTime: "11:30", daysOfWeek: [1] }],
};
const now = new Date("2026-01-05T08:00:00Z");
const task = {
  id: "a",
  title: "Study",
  status: "PENDING",
  estimatedDuration: 60,
};
test("schedule respects wake time, commitments and duration", () => {
  assert.deepEqual(
    schedule([task, task], routine, now).map((t) => [t.startTime, t.endTime]),
    [["11:30", "12:30"]],
  );
});
test("excludes closed tasks and past slots", () => {
  assert.deepEqual(
    schedule(
      ["COMPLETED", "CANCELLED"].map((status) => ({ ...task, status })),
      routine,
      now,
    ),
    [],
  );
  assert.deepEqual(
    schedule([task], routine, new Date("2026-01-05T12:30:00Z")),
    [],
  );
});

test("missed blocks and overdue tasks need a new work date", () => {
  const today = "2026-01-05";
  const overdue = { ...task, deadline: new Date("2026-01-04") };
  const slots = (t) => schedule([t], routine, now).length;
  assert.equal(slots(overdue), 0);
  assert.equal(slots({ ...overdue, plannedFor: today }), 1);
  assert.equal(slots({ ...task, plannedFor: "2026-01-06" }), 0);
  assert.equal(slots({ ...task, plannedFor: "2026-01-04" }), 0);
  assert.equal(slots({ ...task, plannedFor: today, slotEnd: "08:00" }), 0);
  assert.equal(slots({ ...task, plannedFor: today, slotEnd: "08:01" }), 1);
  assert.equal(slots({ ...task, deadline: new Date(today) }), 1);
});

import { week, canExtend } from "../src/services/week.js";
const clock = { today: "2026-01-05", clock: "11:00" };
test("a full task can move to tomorrow, but a deadline today produces a split warning", () => {
  const long = { ...task, estimatedDuration: 120 };
  const future = week([long], routine, clock);
  assert.equal(future.events[0].date, "2026-01-06");
  assert.equal(future.issues[0].largest, 90);
  const urgent = week(
    [{ ...long, deadline: new Date(clock.today) }],
    routine,
    clock,
  );
  assert.equal(urgent.events.length, 0);
  assert.equal(urgent.issues[0].largest, 90);
});
test("short work fills gaps, extensions reserve time, missed work stays a proposal", () => {
  const short = { ...task, id: "b", estimatedDuration: 15 };
  const late = { ...short, id: "c", plannedFor: "2026-01-04" };
  const result = week([task, short, late], routine, clock);
  assert.deepEqual(
    result.events.map((s) => s.taskId),
    ["b", "a"],
  );
  assert.equal(result.recovery[0].startTime, "12:30");
  assert.equal(week([short], routine, clock, 15).events[0].startTime, "11:30");
  assert.equal(
    week(
      [{ ...short, fixedDate: true, plannedFor: "2026-01-07" }],
      routine,
      clock,
    ).events[0].date,
    "2026-01-07",
  );
});

test("extensions can finish at the start of class but cannot overlap it", () => {
  assert.equal(canExtend(routine, clock, 15), true);
  assert.equal(canExtend(routine, clock, 30), false);
  assert.equal(canExtend(routine, { ...clock, clock: "11:15" }, 5), false);
});

test("separate working hours constrain both ends of a scheduled session", () => {
  const hours = {
    ...routine,
    wakeTime: "07:00",
    sleepTime: "23:00",
    preferredWorkStart: "09:00",
    preferredWorkEnd: "10:00",
  };
  assert.deepEqual(
    schedule([task, { ...task, id: "b" }], hours, now).map((s) => [
      s.startTime,
      s.endTime,
    ]),
    [["09:00", "10:00"]],
  );
});
