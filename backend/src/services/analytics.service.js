import { dateKey, activityDays } from "../utils/workday.js";
import db from "../config/prisma.js";
import users from "./user.service.js";
const percent = (n, total) => (total ? Math.round((n * 100) / total) : 0);
export default {
  async getAnalytics(userId) {
    const where = { userId };
    const routine = await db.routine.findUnique({
      where,
      select: { timezone: true },
    });
    const timezone = routine?.timezone || "UTC";
    const todayKey = dateKey(new Date(), timezone);
    const today = new Date(todayKey);
    const start = new Date(today.getTime() - 30 * 86400000);
    const [stats, groups, missions, days] = await Promise.all([
      users.getStats(userId),
      db.task.groupBy({
        by: ["category", "priority", "status"],
        where,
        _count: true,
      }),
      db.mission.groupBy({
        by: ["status"],
        where,
        _sum: { timeFocused: true },
        _count: true,
      }),
      db.task.findMany({
        where: { userId, status: "COMPLETED", completedAt: { gte: start } },
        select: { id: true, title: true, completedAt: true },
        orderBy: { completedAt: "desc" },
      }),
    ]);
    const categoryBreakdown = {},
      priorityBreakdown = {};
    let totalTasks = 0,
      completedTasks = 0;
    for (const g of groups) {
      totalTasks += g._count;
      if (g.status === "COMPLETED") completedTasks += g._count;
      categoryBreakdown[g.category] =
        (categoryBreakdown[g.category] || 0) + g._count;
      priorityBreakdown[g.priority] =
        (priorityBreakdown[g.priority] || 0) + g._count;
    }
    const last30Days = activityDays(today, timezone, days);
    const completedToday = days
      .filter(
        ({ completedAt }) =>
          completedAt >= today.getTime() - 86400000 &&
          dateKey(completedAt, timezone) === todayKey,
      )
      .map(({ id, title }) => ({ id, title }));
    const totalFocusSeconds = missions.reduce(
      (n, m) => n + (m._sum.timeFocused || 0),
      0,
    );
    const totalMissions = missions.reduce((n, m) => n + m._count, 0);
    const completedMissions =
      missions.find((m) => m.status === "COMPLETED")?._count || 0;
    return {
      ...stats,
      totalTasks,
      completedTasks,
      pendingTasks: totalTasks - completedTasks,
      completionRate: percent(completedTasks, totalTasks),
      categoryBreakdown,
      priorityBreakdown,
      last30Days,
      todayGoal: 5,
      todayCompleted: completedToday.length,
      completedToday,
      totalMissions,
      completedMissions,
      missionSuccessRate: percent(completedMissions, totalMissions),
      timezone,
      totalFocusSeconds,
      totalFocusHours: Math.round(totalFocusSeconds / 360) / 10,
    };
  },
};
