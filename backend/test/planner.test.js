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
