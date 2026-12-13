import { missed } from "../services/week.js";
import { Router } from "express";
import { z } from "zod";
import db from "../config/prisma.js";
import { rateLimit } from "express-rate-limit";
import { plan, planningClock, autoPlan } from "../services/plan.service.js";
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
  handle(async (userId, req) => {
    const data = task.parse(req.body);
    const created = await db.task.create({
      data: {
        ...data,
        userId,
        completedAt: data.status === "COMPLETED" ? new Date() : null,
      },
    });
    const result = await autoPlan(userId);
    return {
      ...(await db.task.findUniqueOrThrow({ where: { id: created.id } })),
      planningFailed: !!result?.failed,
    };
  }),
);
api.patch(
  "/tasks/:id",
  handle(async (uid, req) => {
    const data = task
      .partial()
      .refine((v) => Object.keys(v).length)
      .parse(req.body);
    const updated = await db.$transaction(
      async (tx) => {
        const key = where(uid, req);
        const current = await tx.task.findUniqueOrThrow({ where: key });
        if (
          current.slotEnd &&
          data.estimatedDuration !== undefined &&
          data.estimatedDuration !== current.estimatedDuration
        ) {
          const routine = await tx.routine.findUniqueOrThrow({
            where: { userId: uid },
          });
          const { today, clock } = planningClock(routine.timezone);
          if (
            current.plannedFor > today ||
            (current.plannedFor === today && current.slotEnd > clock)
          )
            Object.assign(data, {
              slotStart: null,
              slotEnd: null,
              planMode: null,
            });
        }
        if (data.status && data.status !== current.status) {
          if (["COMPLETED", "CANCELLED"].includes(data.status))
            Object.assign(data, {
              fixedDate: false,
              plannedFor: null,
              slotStart: null,
              slotEnd: null,
              planMode: null,
            });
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
    const result = await autoPlan(uid);
    return { ...updated, planningFailed: !!result?.failed };
  }),
);
api.post(
  "/tasks/:id/reschedule",
  handle(async (userId, req) => {
    const { date } = z.strictObject({ date: z.iso.date() }).parse(req.body);
    const routine = await db.routine.findUniqueOrThrow({ where: { userId } });
    const { today } = planningClock(routine.timezone);
    z.string()
      .refine((d) => d >= today)
      .parse(date);
    const changed = await db.task.update({
      where: {
        ...where(userId, req),
        status: { in: ["PENDING", "IN_PROGRESS"] },
        missions: { none: { status: "ACTIVE" } },
      },
      data: {
        fixedDate: true,
        plannedFor: date,
        slotStart: null,
        slotEnd: null,
        planMode: null,
      },
    });
    const result = await autoPlan(userId);
    return { ...changed, planningFailed: !!result?.failed };
  }),
);
api.delete(
  "/tasks/:id",
  handle(async (uid, req) => {
    const row = await db.task.delete({ where: where(uid, req) });
    await autoPlan(uid);
    return row;
  }),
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
  .refine(({ wakeTime, sleepTime, preferredWorkStart, preferredWorkEnd }) => {
    const start = preferredWorkStart ?? wakeTime;
    const end = preferredWorkEnd ?? sleepTime;
    if (start < wakeTime) return false;
    if (sleepTime > wakeTime) return start < end && end <= sleepTime;
    return start < end || end === sleepTime || end === "00:00";
  })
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
    return db.$transaction(async (tx) => {
      const old = await tx.routine.findUnique({ where: { userId } });
      if (old) {
        const { today, clock } = planningClock(old.timezone);
        // Keep expired blocks so changing availability cannot requeue missed work.
        await tx.task.updateMany({
          where: {
            userId,
            OR: [
              { plannedFor: today, slotEnd: { gt: clock } },
              { plannedFor: { gt: today } },
            ],
          },
          data: { slotStart: null, slotEnd: null, planMode: null },
        });
      }
      return tx.routine.upsert({
        where: { userId },
        create: { userId, ...data, commitments: { create: commitments } },
        update: {
          ...data,
          commitments: { deleteMany: {}, create: commitments },
        },
        include: { commitments: true },
      });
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
    handle(async (uid, req) => {
      const row = await finish(
        uid,
        id.parse(req.params.id),
        action,
        z
          .strictObject({
            appendNotes: z.string().trim().min(1).max(4000).optional(),
            focusTime: z.number().int().min(0).max(86400).default(0),
            focusIntegrity: z.number().int().min(0).max(100).default(100),
          })
          .parse(req.body ?? {}),
      );
      const next = action === "complete" ? await autoPlan(uid) : null;
      return { ...row, planningFailed: !!next?.failed };
    }),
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
api.get(
  "/plan/advice",
  handle((uid) => plan(uid, false, { preview: true })),
);
api.get(
  "/estimates",
  handle(async (uid) => {
    const history = await db.mission.findMany({
      where: { userId: uid, status: "COMPLETED", timeFocused: { gte: 60 } },
      select: {
        timeFocused: true,
        task: { select: { category: true, estimatedDuration: true } },
      },
      orderBy: { endedAt: "desc" },
      take: 100,
    });
    const samples = {};
    for (const { task, timeFocused } of history) {
      if (!task.estimatedDuration) continue;
      (samples[task.category] ??= []).push(
        timeFocused / (task.estimatedDuration * 60),
      );
    }
    const factors = {};
    for (const [category, values] of Object.entries(samples)) {
      const recent = values.slice(0, 10).sort((a, b) => a - b);
      const median = recent[Math.floor((recent.length - 1) / 2)];
      if (recent.length >= 3 && median > 1.05)
        factors[category] = {
          factor: Math.min(3, median),
          count: recent.length,
        };
    }
    return factors;
  }),
);
api.post(
  "/tasks/:id/split",
  handle(async (uid, req) => {
    const { minutes, total } = z
      .strictObject({
        minutes: z.number().int().positive(),
        total: z.number().int().max(1440),
      })
      .refine((v) => v.minutes < v.total)
      .parse(req.body);
    await db.$transaction(
      async (tx) => {
        const t = await tx.task.findUniqueOrThrow({
          where: {
            ...where(uid, req),
            estimatedDuration: total,
            status: { in: ["PENDING", "IN_PROGRESS"] },
            missions: { none: { status: "ACTIVE" } },
          },
        });
        const routine = await tx.routine.findUniqueOrThrow({
          where: { userId: uid },
        });
        if (missed(t, planningClock(routine.timezone)))
          throw Object.assign(new Error("Missed"), { status: 400 });
        const title = t.title.slice(0, 190);
        await tx.task.update({
          where: { id: t.id, updatedAt: t.updatedAt },
          data: {
            title: title + " (1/2)",
            estimatedDuration: minutes,
            slotStart: null,
            slotEnd: null,
            planMode: null,
          },
        });
        await tx.task.create({
          data: {
            userId: uid,
            title: title + " (2/2)",
            category: t.category,
            description: t.description,
            deadline: t.deadline,
            priority: t.priority,
            estimatedDuration: total - minutes,
            plannedFor: t.fixedDate ? t.plannedFor : null,
            fixedDate: t.fixedDate,
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
    return autoPlan(uid);
  }),
);
api.post(
  "/missions/:id/extend",
  handle(async (uid, req) => {
    const { minutes } = z
      .strictObject({
        minutes: z.union([z.literal(5), z.literal(15), z.literal(30)]),
      })
      .parse(req.body);
    await db.mission.findUniqueOrThrow({
      where: { id: id.parse(req.params.id), userId: uid, status: "ACTIVE" },
    });
    return plan(uid, false, { reserve: minutes });
  }),
);
export default api;
