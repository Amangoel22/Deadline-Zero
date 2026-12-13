import assert from "node:assert/strict";
import { databaseTest } from "../test-support/api.js";
const block = {
  title: "Private appointment",
  startTime: "10:00",
  endTime: "11:00",
  daysOfWeek: [1],
};
const routine = {
  wakeTime: "07:00",
  sleepTime: "22:00",
  timezone: "UTC",
  commitments: [block],
};

databaseTest(
  "routine rejects overlapping blocks and replaces valid commitments atomically",
  async (_t, { account }) => {
    const { request } = await account();
    const save = (changes) =>
      request("routine", "POST", { ...routine, ...changes });
    const original = (await save({})).data;
    for (const changes of [
      { timezone: "Invalid/Zone" },
      { sleepTime: "07:00" },
      { preferredWorkStart: "06:00" },
      { preferredWorkEnd: "23:00" },
      { preferredWorkStart: "10:00", preferredWorkEnd: "09:00" },
      { commitments: [block, block] },
      { commitments: [{ ...block, daysOfWeek: [7] }] },
    ]) {
      assert.equal((await save(changes)).status, 400);
      assert.deepEqual((await request("routine")).data, original);
    }
    const next = await save({
      commitments: [block, { ...block, daysOfWeek: [2] }],
    });
    assert.equal(next.data.id, original.id);
    assert.equal(next.data.commitments.length, 2);
    assert.deepEqual((await save({ commitments: [] })).data.commitments, []);
  },
);

databaseTest(
  "AI ranking is opt-in, minimizes data and validates the complete ordering",
  async (t, { account }) => {
    const { request } = await account();
    await request("routine", "POST", routine);
    for (const priority of ["HIGH", "LOW"]) {
      await request("tasks", "POST", {
        title: "Private " + priority,
        description: "Secret notes",
        category: "WORK",
        priority,
        estimatedDuration: 20,
      });
    }
    const calls = [];
    let order = [1, 0];
    t.mock.method(globalThis, "fetch", async (url, init) => {
      calls.push({ url, init });
      return Response.json({
        candidates: [{ content: { parts: [{ text: JSON.stringify(order) }] } }],
      });
    });
    const previous = [process.env.GEMINI_MODEL, process.env.GEMINI_API_KEY];
    t.after(() => {
      for (const [i, key] of ["GEMINI_MODEL", "GEMINI_API_KEY"].entries()) {
        if (previous[i] === undefined) delete process.env[key];
        else process.env[key] = previous[i];
      }
    });
    process.env.GEMINI_MODEL = "test-model";
    process.env.GEMINI_API_KEY = "fake-test-key";
    const build = (ai) => request("plan", "POST", { ai });
    assert.equal((await build(false)).data.mode, "local");
    assert.equal(calls.length, 0);
    assert.equal((await build(true)).data.mode, "ai");
    assert.equal(calls.length, 1);
    const body = calls[0].init.body;
    assert.doesNotMatch(
      body,
      /Private|Secret notes|fake-test-key|userId|taskId|commitments/,
    );
    const prompt = JSON.parse(body).contents[0].parts[0].text;
    const entries = JSON.parse(prompt.slice(prompt.indexOf("[")));
    assert.deepEqual(
      entries,
      ["HIGH", "LOW"].map((priority, index) => ({
        index,
        priority,
        estimatedDuration: 20,
        hoursLeft: null,
      })),
    );
    for (order of [[1, 1], [1], [0, 2], ["1", 0]]) {
      assert.equal((await build(true)).data.mode, "fallback");
    }
    assert.equal((await build(true)).status, 429);
    assert.equal(calls.length, 5);
  },
);

databaseTest(
  "missed work is excluded until the owner explicitly reschedules it",
  async (_t, { account, db }) => {
    const a = await account(),
      b = await account();
    // Pick a time zone with at least 10 hours remaining.
    const timezone = new Date().getUTCHours() < 12 ? "UTC" : "Etc/GMT+12";
    const today = new Intl.DateTimeFormat("sv-SE", {
      timeZone: timezone,
    }).format(new Date());
    await a.request("routine", "POST", {
      ...routine,
      timezone,
      commitments: [],
    });
    await b.request("routine", "POST", routine);
    const make = async (fields) =>
      db.task.create({
        data: { title: "Draft", category: "WORK", userId: a.id, ...fields },
      });
    const late = await make({ deadline: new Date("2000-01-01") });
    const missed = await make({ plannedFor: today, slotEnd: "00:00" });
    const normal = await make({});
    const build = async () =>
      (await a.request("plan", "POST", {})).data.schedule.map((t) => t.taskId);
    const move = (owner, task, date) =>
      owner.request("tasks/" + task.id + "/reschedule", "POST", { date });
    assert.deepEqual(await build(), [normal.id]);
    await a.request("routine", "POST", {
      ...routine,
      timezone,
      commitments: [],
      wakeTime: "08:00",
    });
    assert.equal((await a.request("tasks/" + normal.id)).data.slotEnd, null);
    assert.equal((await a.request("tasks/" + missed.id)).data.slotEnd, "00:00");
    assert.equal((await move(b, late, today)).status, 404);
    assert.equal((await move(a, late, "2000-01-01")).status, 400);
    assert.equal((await move(a, late, "2099-01-01")).status, 200);
    assert.deepEqual(await build(), [normal.id]);
    assert.equal((await move(a, missed, today)).data.slotEnd, null);
    assert.deepEqual((await build()).sort(), [normal.id, missed.id].sort());
    assert.equal(
      (await move(a, late, today)).data.deadline,
      late.deadline.toISOString(),
    );
    assert.equal((await build()).length, 3);
  },
);

databaseTest(
  "new tasks receive slots and estimates use only the owner's completed focus history",
  async (_t, { account, db }) => {
    const a = await account(),
      b = await account();
    await a.request("routine", "POST", { ...routine, commitments: [] });
    const task = (
      await a.request("tasks", "POST", {
        title: "Prepare",
        category: "WORK",
        estimatedDuration: 30,
      })
    ).data;
    assert.ok(task.slotStart && task.slotEnd && task.plannedFor);
    const mission = {
      userId: a.id,
      taskId: task.id,
      status: "COMPLETED",
      timeFocused: 2700,
      endedAt: new Date(),
    };
    await db.mission.createMany({ data: [mission, mission] });
    assert.deepEqual((await a.request("estimates")).data, {});
    await db.mission.create({ data: mission });
    assert.deepEqual((await a.request("estimates")).data.WORK, {
      count: 3,
      factor: 1.5,
    });
    assert.deepEqual((await b.request("estimates")).data, {});
    const split = (u, minutes) =>
      u.request("tasks/" + task.id + "/split", "POST", { minutes, total: 30 });
    assert.equal((await split(b, 10)).status, 404);
    assert.equal((await split(a, 30)).status, 400);
    assert.equal((await split(a, 10)).status, 200);
    assert.deepEqual(
      (await a.request("tasks")).data.map((t) => t.estimatedDuration).sort(),
      [10, 20],
    );
  },
);
