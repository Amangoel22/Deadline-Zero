import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";

export function databaseTest(name, run) {
  test(
    name,
    {
      skip:
        !process.env.TEST_DATABASE_URL &&
        "Set TEST_DATABASE_URL to a migrated local test database",
    },
    async (t) => {
      const url = new URL(process.env.TEST_DATABASE_URL);
      assert.ok(
        ["localhost", "127.0.0.1"].includes(url.hostname) &&
          (!url.searchParams.has("host") ||
            url.searchParams.get("host").startsWith("/private/tmp/")),
      );
      process.env.DATABASE_URL = url.href;
      process.env.NODE_ENV = "test";
      process.env.APP_ORIGIN = "http://localhost:3000";
      delete process.env.GEMINI_MODEL;
      const { default: db } = await import("../src/config/prisma.js");
      const { default: app } = await import("../src/app.js");
      const { issueReset, token, digest } =
        await import("../src/services/auth.service.js");
      // Keep the HTTP transport separate so planner tests can stub outbound fetch.
      const request = globalThis.fetch;
      const server = app.listen(0, "127.0.0.1");
      await once(server, "listening");
      const accounts = [];
      t.after(async () => {
        server.close();
        try {
          await db.user.deleteMany({ where: { email: { in: accounts } } });
        } finally {
          await db.$disconnect();
        }
      });
      async function call(path, method = "GET", body, cookie = "", extra = {}) {
        const res = await request(
          "http://127.0.0.1:" + server.address().port + "/api/" + path,
          {
            method,
            headers: {
              cookie,
              "Content-Type": "application/json",
              "X-Deadline-Zero": "1",
              ...extra,
            },
            body: JSON.stringify(body),
          },
        );
        const text = await res.text();
        assert.doesNotMatch(
          text,
          /password|resetHash|PrismaClient|DATABASE_URL/i,
        );
        return {
          headers: res.headers,
          status: res.status,
          data: text.startsWith("{") ? JSON.parse(text).data : null,
          cookie: res.headers.get("set-cookie"),
        };
      }

      function email() {
        const value = randomUUID() + "@example.org";
        accounts.push(value);
        return value;
      }
      // Tests outside the login suite seed a short-lived session for a unique user.
      async function account() {
        const secret = token();
        const user = await db.user.create({
          data: {
            email: email(),
            name: "Fixture",
            sessions: {
              create: {
                digest: digest(secret),
                expiresAt: new Date(Date.now() + 60000),
              },
            },
          },
        });
        return {
          ...user,
          request: (path, method, body) =>
            call(path, method, body, "dz=" + secret),
        };
      }
      await run(t, { db, call, email, account, issueReset });
    },
  );
}
