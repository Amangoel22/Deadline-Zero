import test from "node:test";
import assert from "node:assert/strict";
import { calculateDecision } from "../src/utils/decisionEngine.js";

test("priority and task length influence ranking without a deadline", () => {
  const score = (priority, estimatedDuration) =>
    calculateDecision({ priority, estimatedDuration }).score;
  assert.deepEqual(
    ["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((p) => score(p, 45)),
    [25, 35, 45, 55],
  );
  assert.equal(score("HIGH", 46), 40);
  assert.equal(score("high", 91), 35);
});

test("deadline scores change at the documented hour boundaries", (t) => {
  const now = Date.UTC(2026, 0, 5, 9);
  t.mock.method(Date, "now", () => now);
  const score = (hours) =>
    calculateDecision({
      priority: "MEDIUM",
      estimatedDuration: 60,
      deadline: new Date(now + hours * 3600000),
    }).score;
  assert.deepEqual(
    [3, 3.01, 12, 12.01, 24, 24.01, 72, 72.01].map(score),
    [70, 60, 60, 50, 50, 40, 40, 30],
  );
});

test("decision estimates stay bounded for urgent and low priority tasks", () => {
  const urgent = calculateDecision(
    { priority: "CRITICAL", deadline: new Date(0), estimatedDuration: 20 },
    { preferredWorkStart: "08:00", preferredWorkEnd: "11:00" },
  );
  assert.equal(urgent.successNow, 95);
  assert.equal(
    calculateDecision({ priority: "LOW", estimatedDuration: 120 }).tomorrow,
    5,
  );
});
