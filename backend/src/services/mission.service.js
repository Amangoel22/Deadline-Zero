import { dayGap } from "../utils/workday.js";
import db from "../config/prisma.js";
export function start(userId, taskId) {
  return db.$transaction(
    async (tx) => {
      await tx.task.findUniqueOrThrow({
        where: {
          id: taskId,
          userId,
          status: { in: ["PENDING", "IN_PROGRESS"] },
        },
      });
      return tx.mission.create({
        data: { userId, taskId, status: "ACTIVE", startedAt: new Date() },
        include: { task: true },
      });
    },
    { isolationLevel: "Serializable" },
  );
}
export function missionXP(priority, integrity) {
  const base = { CRITICAL: 100, HIGH: 70, MEDIUM: 50, LOW: 30 }[priority];
  return Math.round((base * integrity) / 100);
}
export function finish(
  userId,
  id,
  action,
  { focusTime: seconds, focusIntegrity },
) {
  return db.$transaction(async (tx) => {
    const where = { id, userId, status: "ACTIVE" };
    const row = await tx.mission.findUniqueOrThrow({ where });
    const endedAt = new Date();
    const complete = action === "complete";
    const timeFocused = Math.max(
      0,
      Math.min(
        seconds,
        Math.floor((endedAt - (row.startedAt || row.createdAt)) / 1000),
      ),
    );
    const mission = await tx.mission.update({
      where,
      data: {
        endedAt,
        timeFocused,
        focusIntegrity,
        status: complete ? "COMPLETED" : "INTERRUPTED",
      },
    });
    if (complete) {
      const task = await tx.task.update({
        where: {
          id: row.taskId,
          userId,
          status: { in: ["PENDING", "IN_PROGRESS"] },
        },
        data: {
          status: "COMPLETED",
          completedAt: endedAt,
          fixedDate:false,plannedFor: null,
          slotStart: null,
          slotEnd: null,
          planMode: null,
        },
      });
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          lastActive: true,
          streak: true,
          routine: { select: { timezone: true } },
        },
      });
      const gap = user.lastActive
        ? dayGap(endedAt, user.lastActive, user.routine?.timezone)
        : Infinity;
      const xpEarned = missionXP(task.priority, focusIntegrity);
      await tx.user.update({
        where: { id: userId },
        data: {
          lastActive: endedAt,
          streak: gap === 0 ? user.streak : gap === 1 ? user.streak + 1 : 1,
          xp: { increment: xpEarned },
        },
      });
      return { ...mission, xpEarned };
    }
    return mission;
  });
}
