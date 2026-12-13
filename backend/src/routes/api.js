import { Router } from "express";
import { z } from "zod";
import db from "../config/prisma.js";
import { rateLimit } from "express-rate-limit";
import { plan } from "../services/plan.service.js";
import { start, finish } from "../services/mission.service.js";
import analytics from "../services/analytics.service.js";
import achievements from "../services/achievement.service.js";
import users from "../services/user.service.js";

const api = Router();
const handle = (fn) => async (req, res) =>
  res.json({ success: true, data: await fn(req.user.id, req) });
const id = z.uuid();
const title = z.string().trim().min(1).max(200);
const filters = z.strictObject({
  category: z.enum(["COLLEGE", "CODING", "PERSONAL", "HEALTH", "WORK"]),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
});
const task = filters.partial().extend({
  title,
  category: filters.shape.category,
  description: z.string().max(4000).nullable().optional(),
  estimatedDuration: z.number().int().min(1).max(1440).nullable().optional(),
  deadline: z
    .union([z.iso.date(), z.iso.datetime({ offset: true })])
    .transform((s) => new Date(s))
    .nullable()
    .optional(),
});
const where = (userId, req) => ({ id: id.parse(req.params.id), userId });
api.get(
  "/tasks",
  handle((userId, req) => {
    const { offset, ...query } = filters
      .partial()
      .extend({
        offset: z.coerce.number().int().min(0).max(1000000).default(0),
      })
      .parse(req.query);
    return db.task.findMany({
      where: { userId, ...query },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: offset,
      take: 100,
    });
  }),
);
api.get(
  "/tasks/:id",
  handle((uid, req) => db.task.findUniqueOrThrow({ where: where(uid, req) })),
);
api.post(
  "/tasks",
  handle((userId, req) => {
    const data = task.parse(req.body);
    return db.task.create({
      data: {
        ...data,
        userId,
        completedAt: data.status === "COMPLETED" ? new Date() : null,
      },
    });
  }),
);
api.patch(
  "/tasks/:id",
  handle((uid, req) => {
    const data = task
      .partial()
      .refine((v) => Object.keys(v).length)
      .parse(req.body);
    return db.$transaction(
      async (tx) => {
        const key = where(uid, req);
        const current = await tx.task.findUniqueOrThrow({ where: key });
        if (data.status && data.status !== current.status) {
          data.completedAt = data.status === "COMPLETED" ? new Date() : null;
          if (["CANCELLED", "COMPLETED"].includes(data.status))
            await tx.mission.updateMany({
              where: { userId: uid, taskId: key.id, status: "ACTIVE" },
              data: { status: "INTERRUPTED", endedAt: new Date() },
            });
        }
        return tx.task.update({ where: key, data });
      },
      { isolationLevel: "Serializable" },
    );
  }),
);
api.delete(
  "/tasks/:id",
  handle((uid, req) => db.task.delete({ where: where(uid, req) })),
);

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const commitment = z
  .strictObject({
    title,
    startTime: clock,
    endTime: clock,
    daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  })
  .refine((c) => c.startTime < c.endTime);
const routine = z
  .strictObject({
    wakeTime: clock,
    sleepTime: clock,
    preferredWorkStart: clock.nullish(),
    preferredWorkEnd: clock.nullish(),
    timezone: z
      .string()
      .max(64)
      .refine((t) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: t });
          return true;
        } catch {
          return false;
        }
      })
      .default("Asia/Kolkata"),
    commitments: z.array(commitment).max(100),
  })
  .refine((r) => r.wakeTime !== r.sleepTime)
  .refine(({ commitments }) =>
    commitments.every(
      (entry, index) =>
        !commitments
          .slice(0, index)
          .some(
            (other) =>
              entry.startTime < other.endTime &&
              entry.endTime > other.startTime &&
              entry.daysOfWeek.some((day) => other.daysOfWeek.includes(day)),
          ),
    ),
  );
api.get(
  "/routine",
  handle((userId) =>
    db.routine.findUnique({
      where: { userId },
      include: { commitments: true },
    }),
  ),
);
api.post(
  "/routine",
  handle((userId, req) => {
    const { commitments, ...data } = routine.parse(req.body);
    return db.routine.upsert({
      where: { userId },
      create: { userId, ...data, commitments: { create: commitments } },
      update: { ...data, commitments: { deleteMany: {}, create: commitments } },
      include: { commitments: true },
    });
  }),
);
api.get(
  "/missions/active",
  handle((userId) =>
    db.mission.findFirst({
      where: { userId, status: "ACTIVE" },
      include: { task: true },
    }),
  ),
);
api.get(
  "/missions/history",
  handle((userId) =>
    db.mission.findMany({
      where: { userId, status: "COMPLETED" },
      orderBy: { endedAt: "desc" },
      take: 5,
      include: { task: true },
    }),
  ),
);
api.post(
  "/missions/start",
  handle((uid, req) =>
    start(uid, z.strictObject({ taskId: id }).parse(req.body).taskId),
  ),
);
for (const action of ["complete", "interrupt"]) {
  api.patch(
    "/missions/:id/" + action,
    handle((uid, req) =>
      finish(
        uid,
        id.parse(req.params.id),
        action,
        z
          .strictObject({
            focusTime: z.number().int().min(0).max(86400).default(0),
            focusIntegrity: z.number().int().min(0).max(100).default(100),
          })
          .parse(req.body ?? {}),
      ),
    ),
  );
}
api.post(
  "/plan",
  rateLimit({ limit: 6, windowMs: 60000, keyGenerator: (req) => req.user.id }),
  handle((uid, req) =>
    plan(
      uid,
      z.strictObject({ ai: z.boolean().default(false) }).parse(req.body ?? {})
        .ai,
    ),
  ),
);
api.get(
  "/users/stats",
  handle((uid) => users.getStats(uid)),
);
api.get(
  "/analytics",
  handle((uid) => analytics.getAnalytics(uid)),
);
api.get(
  "/achievements",
  handle((uid) => achievements.getAchievements(uid)),
);
api.post("/achievements/:badgeId/unlock", async (req, res) => {
  const result = await achievements.unlock(req.user.id, req.params.badgeId);
  if (!result)
    return res.status(409).json({ message: "Achievement unavailable" });
  res.json({ success: true, data: result });
});
export default api;
