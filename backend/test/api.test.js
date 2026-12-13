import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { databaseTest } from "../test-support/api.js";
databaseTest(
  "API with disposable PostgreSQL",
  async (t, { db, call, email, issueReset }) => {
    const accounts = [email(), email()];
    const password = randomUUID().slice(0, 8);
    const shortSignup = await call("auth/signup", "POST", {
      email: accounts[0],
      name: "Test",
      password: password.slice(0, 7),
    });
    assert.equal(shortSignup.status, 400);
    const [a, b] = await Promise.all(
      accounts.map(async (email) => {
        const r = await call("auth/signup", "POST", {
          email,
          name: "Test",
          password,
        });
        assert.equal(r.status, 201);
        assert.match(r.cookie, /HttpOnly/);
        assert.match(r.cookie, /SameSite=Lax/i);
        assert.deepEqual(Object.keys(r.data).sort(), ["email", "id", "name"]);
        return { ...r.data, cookie: r.cookie.split(";")[0] };
      }),
    );
    await t.test("authentication, origin and response boundaries", async () => {
      for (const path of [
        "tasks",
        "users",
        "missions/active",
        "analytics",
        "routine",
        "achievements",
      ])
        assert.equal((await call(path)).status, 401);
      assert.equal(
        (await call("users", "GET", undefined, a.cookie)).status,
        404,
      );
      assert.equal(
        (
          await call("auth/me", "GET", undefined, a.cookie, {
            Origin: "https://example.org",
          })
        ).status,
        403,
      );
      assert.equal(
        (await call("tasks", "POST", {}, a.cookie, { "X-Deadline-Zero": "" }))
          .status,
        403,
      );
      const user = await db.user.findUnique({
        where: { id: a.id },
        select: { passwordHash: true },
      });
      assert.match(user.passwordHash, /^s1:/);
      assert.equal(
        (
          await call("auth/login", "POST", {
            email: a.email,
            password: "wrong",
          })
        ).status,
        401,
      );
      assert.equal(
        (await call("auth/login", "POST", { email: a.email, password })).status,
        200,
      );
    });
    const input = {
      title: "Study",
      category: "WORK",
      priority: "HIGH",
      estimatedDuration: 45,
    };
    const task = (await call("tasks", "POST", input, a.cookie)).data;
    await t.test("strict validation and account isolation", async () => {
      assert.equal(
        (await call("tasks", "POST", { ...input, userId: b.id }, a.cookie))
          .status,
        400,
      );
      assert.equal(
        (
          await call(
            "tasks",
            "POST",
            { ...input, estimatedDuration: -1 },
            a.cookie,
          )
        ).status,
        400,
      );
      assert.deepEqual(
        (await call("tasks", "GET", undefined, b.cookie)).data,
        [],
      );
      for (const method of ["GET", "PATCH", "DELETE"])
        assert.equal(
          (
            await call(
              "tasks/" + task.id,
              method,
              method === "PATCH" ? { title: "Change" } : undefined,
              b.cookie,
            )
          ).status,
          404,
        );
      assert.equal(
        (await call("missions/start", "POST", { taskId: task.id }, b.cookie))
          .status,
        404,
      );
    });
    await t.test("routine replacement validates before mutation", async () => {
      const routine = {
        wakeTime: "07:00",
        sleepTime: "23:00",
        commitments: [
          {
            title: "Class",
            startTime: "08:30",
            endTime: "10:00",
            daysOfWeek: [1],
          },
        ],
      };
      assert.equal(
        (await call("routine", "POST", routine, a.cookie)).status,
        200,
      );
      assert.equal(
        (
          await call(
            "routine",
            "POST",
            { ...routine, commitments: [{}] },
            a.cookie,
          )
        ).status,
        400,
      );
      assert.equal(
        (await call("routine", "GET", undefined, a.cookie)).data.commitments
          .length,
        1,
      );
      assert.equal(
        (await call("routine", "GET", undefined, b.cookie)).data,
        null,
      );
      assert.equal(
        (await call("plan", "POST", { ai: true }, a.cookie)).data.mode,
        "fallback",
      );
    });
    await t.test(
      "concurrent completion credits exactly one reward",
      async () => {
        const start = () =>
          call("missions/start", "POST", { taskId: task.id }, a.cookie);
        const mission = (await start()).data;
        assert.equal((await start()).status, 409);
        const finish = (cookie, focusIntegrity = 96) =>
          call(
            "missions/" + mission.id + "/complete",
            "PATCH",
            { focusIntegrity },
            cookie,
          );
        assert.equal((await finish(a.cookie, 101)).status, 400);
        assert.equal((await finish(b.cookie)).status, 404);
        const outcomes = await Promise.all([
          finish(a.cookie),
          finish(a.cookie),
        ]);
        assert.deepEqual(outcomes.map((r) => r.status).sort(), [200, 404]);
        const stats = (await call("analytics", "GET", undefined, a.cookie))
          .data;
        const completed = outcomes.find((r) => r.status === 200).data;
        assert.equal(completed.focusIntegrity, 96);
        assert.equal(completed.xpEarned, 67);
        assert.equal(stats.xp, 67);
        assert.equal(stats.todayCompleted, 1);
        assert.deepEqual(stats.completedToday, [
          { id: task.id, title: task.title },
        ]);
        assert.equal(stats.totalFocusHours, 0);
        assert.deepEqual(
          (await call("plan", "POST", {}, a.cookie)).data.schedule,
          [],
        );
      },
    );
    await t.test(
      "interrupt releases the active slot without awarding XP",
      async () => {
        const open = (await call("tasks", "POST", input, b.cookie)).data;
        const started = (
          await call("missions/start", "POST", { taskId: open.id }, b.cookie)
        ).data;
        assert.equal(
          (await call("missions/active", "GET", undefined, b.cookie)).data.id,
          started.id,
        );
        const ended = await call(
          "missions/" + started.id + "/interrupt",
          "PATCH",
          { focusTime: 100 },
          b.cookie,
        );
        assert.equal(ended.data.status, "INTERRUPTED");
        assert.equal(
          (await call("missions/active", "GET", undefined, b.cookie)).data,
          null,
        );
        assert.equal(
          (await call("users/stats", "GET", undefined, b.cookie)).data.xp,
          0,
        );
        assert.equal(
          (await call("tasks/" + open.id, "GET", undefined, b.cookie)).data
            .status,
          "PENDING",
        );
        assert.equal(
          (await call("tasks/" + open.id, "DELETE", undefined, b.cookie))
            .status,
          200,
        );
      },
    );
    await t.test("expired sessions fail closed", async () => {
      const r = await call("auth/login", "POST", { email: b.email, password });
      const cookie = r.cookie.split(";")[0];
      const { digest } = await import("../src/services/auth.service.js");
      await db.session.update({
        where: { digest: digest(cookie.split("=")[1]) },
        data: { expiresAt: new Date(0) },
      });
      assert.equal(
        (await call("auth/me", "GET", undefined, cookie)).status,
        401,
      );
    });
    await t.test(
      "single-use recovery and server logout revoke sessions",
      async () => {
        const code = await issueReset(a.email);
        const shortReset = await call("auth/reset", "POST", {
          code,
          password: "1234567",
        });
        assert.equal(shortReset.status, 400);
        const body = { code, password: randomUUID().slice(0, 8) };
        assert.equal((await call("auth/reset", "POST", body)).status, 204);
        assert.equal((await call("auth/reset", "POST", body)).status, 404);
        assert.equal(
          (await call("auth/me", "GET", undefined, a.cookie)).status,
          401,
        );
        assert.equal(
          (await call("auth/logout", "POST", {}, b.cookie)).status,
          204,
        );
        assert.equal(
          (await call("auth/me", "GET", undefined, b.cookie)).status,
          401,
        );
      },
    );
  },
);
