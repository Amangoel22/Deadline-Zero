import assert from "node:assert/strict";
import { databaseTest } from "../test-support/api.js";

databaseTest(
  "mission history returns the five latest completions for the owner",
  async (_t, { account, db }) => {
    const a = await account(),
      b = await account();
    for (const user of [a, b]) {
      const task = await db.task.create({
        data: { title: "History", category: "PERSONAL", userId: user.id },
      });
      await db.mission.createMany({
        data: Array.from({ length: 8 }, (_, i) => ({
          userId: user.id,
          taskId: task.id,
          status: i === 7 ? "INTERRUPTED" : "COMPLETED",
          endedAt: new Date(Date.UTC(2026, 0, i + 1)),
          timeFocused: 450,
        })),
      });
    }
    const { data } = await a.request("missions/history");
    assert.deepEqual(
      data.map((m) => new Date(m.endedAt).getUTCDate()),
      [7, 6, 5, 4, 3],
    );
    assert.ok(data.every((m) => m.userId === a.id && m.task.userId === a.id));
    const stats = (await a.request("analytics")).data;
    assert.equal(stats.totalMissions, 8);
    assert.equal(stats.completedMissions, 7);
    assert.equal(stats.totalFocusHours, 1);
    assert.equal(stats.missionSuccessRate, 88);
  },
);

databaseTest(
  "progress milestones unlock only for the completing account",
  async (_t, { account, db }) => {
    const a = await account(),
      b = await account();
    const eligible = async (user) =>
      (await user.request("achievements")).data
        .filter((x) => x.ready || x.unlocked)
        .map((x) => x.id)
        .sort();
    assert.deepEqual(await eligible(a), []);
    const task = (
      await a.request("tasks", "POST", {
        title: "Launch",
        category: "WORK",
        priority: "CRITICAL",
      })
    ).data;
    const mission = (
      await a.request("missions/start", "POST", { taskId: task.id })
    ).data;
    const result = await a.request(
      "missions/" + mission.id + "/complete",
      "PATCH",
      { focusTime: 0 },
    );
    assert.equal(result.data.xpEarned, 100);
    assert.deepEqual(await eligible(a), ["first-task", "hundred-xp"]);
    const stats = (await a.request("users/stats")).data;
    assert.equal(stats.level, 2);
    assert.equal(stats.nextLevelXP, 250);
    assert.equal(stats.streak, 1);
    await db.task.createMany({
      data: Array.from({ length: 9 }, () => ({
        title: "Done",
        status: "COMPLETED",
        category: "COLLEGE",
        userId: a.id,
        completedAt: new Date(),
      })),
    });
    assert.deepEqual(await eligible(a), [
      "first-task",
      "hundred-xp",
      "ten-tasks",
    ]);
    const badges = (await a.request("achievements")).data;
    assert.equal(badges.length, 15);
    assert.ok(
      badges.every(
        (x) => x.requirement && x.target > 0 && x.progress <= x.target,
      ),
    );
    assert.equal(badges.find((x) => x.id === "fifty-tasks").progress, 10);
    await db.mission.update({
      where: { id: mission.id },
      data: { timeFocused: 1800, focusIntegrity: 96 },
    });
    assert.ok((await eligible(a)).includes("focus-30"));
    assert.ok(!(await eligible(a)).includes("perfect-focus"));
    await db.mission.update({
      where: { id: mission.id },
      data: { focusIntegrity: 100 },
    });
    assert.ok((await eligible(a)).includes("perfect-focus"));
    const claim = (u) =>
      u.request("achievements/first-task/unlock", "POST", {});
    assert.equal((await claim(b)).status, 409);
    assert.equal(badges.find((x) => x.id === "first-task").unlocked, false);
    const responses = await Promise.all([claim(a), claim(a)]);
    assert.deepEqual(responses.map((r) => r.data.created).sort(), [
      false,
      true,
    ]);
    await db.task.deleteMany({ where: { userId: a.id } });
    const saved = (await a.request("achievements")).data.find(
      (x) => x.id === "first-task",
    );
    assert.ok(saved.unlocked && !saved.ready);
    assert.deepEqual(await eligible(b), []);
    assert.equal((await b.request("analytics")).data.totalTasks, 0);
  },
);
