import assert from "node:assert/strict";
import test from "node:test";
import { missionXP } from "../src/services/mission.service.js";

test("mission rewards scale with integrity and round to whole XP", () => {
  assert.equal(missionXP("CRITICAL", 75), 75);
  assert.equal(missionXP("HIGH", 96), 67);
  assert.equal(missionXP("MEDIUM", 75), 38);
  assert.equal(missionXP("LOW", 100), 30);
  assert.equal(missionXP("CRITICAL", 0), 0);
});
