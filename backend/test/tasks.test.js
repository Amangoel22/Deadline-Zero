import assert from "node:assert/strict";
import { databaseTest } from "../test-support/api.js";

databaseTest(
  "task pages are stable and scoped to the current account",
  async (_t, { db, account }) => {
    const a = await account(),
      b = await account();
    const createdAt = new Date("2026-01-01T12:00:00Z");
    const rows = Array.from({ length: 103 }, (_, i) => ({
      userId: a.id,
      title: "Task " + i,
      category: "WORK",
      createdAt,
      priority: i < 3 ? "HIGH" : "LOW",
    }));
    await db.task.createMany({ data: [...rows, { ...rows[0], userId: b.id }] });
    const first = await a.request("tasks");
    const second = await a.request("tasks?offset=100");
    assert.equal(first.data.length, 100);
    assert.equal(second.data.length, 3);
    const all = [...first.data, ...second.data];
    assert.equal(new Set(all.map((row) => row.id)).size, 103);
    assert.ok(all.every((row) => row.userId === a.id));
    const filtered = await a.request(
      "tasks?priority=HIGH&category=WORK&status=PENDING",
    );
    assert.equal(filtered.data.length, 3);
    assert.ok(filtered.data.every((row) => row.priority === "HIGH"));
    for (const query of ["offset=-1", "category=unknown", "userId=" + b.id])
      assert.equal((await a.request("tasks?" + query)).status, 400);
  },
);

databaseTest(
  "editing, completing and reopening tasks preserves accurate statistics",
  async (_t, { account }) => {
    const { request } = await account();
    const task = (
      await request("tasks", "POST", { title: "Review", category: "WORK" })
    ).data;
    const patch = (body) => request("tasks/" + task.id, "PATCH", body);
    for (const invalid of [
      {},
      { title: " " },
      { deadline: "2026-02-30" },
      { estimatedDuration: 1441 },
      { completedAt: new Date() },
    ])
      assert.equal((await patch(invalid)).status, 400);
    const started = await request("missions/start", "POST", {
      taskId: task.id,
    });
    assert.equal(started.status, 200);
    const completed = (await patch({ status: "COMPLETED" })).data;
    assert.ok(completed.completedAt);
    const edit = (await patch({ title: "Updated", status: "COMPLETED" })).data;
    assert.equal(edit.completedAt, completed.completedAt);
    assert.equal((await request("missions/active")).data, null);
    assert.equal(
      (await request("missions/" + started.data.id + "/complete", "PATCH", {}))
        .status,
      404,
    );
    const stats = (await request("analytics")).data;
    assert.equal(stats.completedTasks, 1);
    assert.equal(stats.completedMissions, 0);
    assert.equal(stats.xp, 0);
    assert.equal((await patch({ status: "PENDING" })).data.completedAt, null);
    assert.equal((await request("analytics")).data.completedTasks, 0);
  },
);

databaseTest(
  "session notes append once, preserve the original and roll back on overflow",
  async (_t, { account }) => {
    const { request } = await account();
    const task = (
      await request("tasks", "POST", {
        title: "Slides",
        category: "WORK",
        description: "Original",
      })
    ).data;
    const begin = async () =>
      (await request("missions/start", "POST", { taskId: task.id })).data.id;
    const first = await begin();
    const interrupt = (appendNotes) =>
      request("missions/" + first + "/interrupt", "PATCH", { appendNotes });
    assert.equal((await interrupt("a".repeat(4000))).status, 400);
    assert.equal((await request("missions/active")).data.id, first);
    assert.equal((await interrupt("Draft")).status, 200);
    assert.equal((await interrupt("Draft")).status, 404);
    const open = (await request("tasks/" + task.id)).data;
    assert.equal(open.status, "PENDING");
    assert.equal(open.description, "Original\n\nDraft");
    assert.equal((await request("users/stats")).data.xp, 0);
    const second = await begin();
    assert.equal(
      (
        await request("missions/" + second + "/complete", "PATCH", {
          appendNotes: "Final",
        })
      ).status,
      200,
    );
    const done = (await request("tasks/" + task.id)).data;
    assert.equal(done.description, "Original\n\nDraft\n\nFinal");
    assert.equal(done.status, "COMPLETED");
  },
);
