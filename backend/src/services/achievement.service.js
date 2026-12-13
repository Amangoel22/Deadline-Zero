import prisma from "../config/prisma.js";
import users from "./user.service.js";

export default {
  async unlock(userId, badgeId) {
    const badge = (await this.getAchievements(userId)).find(
      (b) => b.id === badgeId,
    );
    if (!badge || (!badge.ready && !badge.unlocked)) return null;
    const { count } = await prisma.achievementUnlock.createMany({
      data: [{ userId, badgeId }],
      skipDuplicates: true,
    });
    return { created: count === 1 };
  },
  async getAchievements(userId) {
    const where = { userId, status: "COMPLETED" };
    const [{ xp, streak }, tasks, totals, perfect, claims] = await Promise.all([
      users.getStats(userId),
      prisma.task.count({ where }),
      prisma.mission.aggregate({
        where,
        _count: true,
        _sum: { timeFocused: true },
      }),
      prisma.mission.count({
        where: { ...where, focusIntegrity: 100, timeFocused: { gte: 1500 } },
      }),
      prisma.achievementUnlock.findMany({
        where: { userId },
        select: { badgeId: true },
      }),
    ]);
    const claimed = new Set(claims.map((c) => c.badgeId));
    const minutes = Math.floor((totals._sum.timeFocused ?? 0) / 60);
    const missions = totals._count;
    const badge = (id, title, icon, requirement, value, target) => ({
      id,
      title,
      icon,
      requirement,
      target,
      progress: claimed.has(id) ? target : Math.min(value, target),
      ready: !claimed.has(id) && value >= target,
      unlocked: claimed.has(id),
    });
    return [
      badge(
        "first-task",
        "First Task",
        "🚀",
        "Complete your first task.",
        tasks,
        1,
      ),
      badge("ten-tasks", "Task Slayer", "🏆", "Complete 10 tasks.", tasks, 10),
      badge(
        "fifty-tasks",
        "Half Century",
        "🎯",
        "Complete 50 tasks.",
        tasks,
        50,
      ),
      badge("hundred-xp", "100 XP Club", "⭐", "Earn 100 XP.", xp, 100),
      badge("five-hundred-xp", "Rising Star", "🌟", "Earn 500 XP.", xp, 500),
      badge("thousand-xp", "Four Figures", "💎", "Earn 1,000 XP.", xp, 1000),
      badge(
        "five-missions",
        "On a Roll",
        "🛰️",
        "Finish 5 missions.",
        missions,
        5,
      ),
      badge(
        "twenty-five-missions",
        "Mission Veteran",
        "🧭",
        "Finish 25 missions.",
        missions,
        25,
      ),
      badge(
        "perfect-focus",
        "In the Zone",
        "🛡️",
        "Finish one mission with 25+ focused minutes and 100% integrity.",
        perfect,
        1,
      ),
      ...[
        [30, "Getting Started", "⏱️"],
        [120, "Deep Work", "🎧"],
        [600, "Focus Master", "🧠"],
      ].map(([n, title, icon]) =>
        badge(
          "focus-" + n,
          title,
          icon,
          `Log ${n} focus minutes across completed missions.`,
          minutes,
          n,
        ),
      ),
      ...[
        [3, "three-day-streak", "⚡"],
        [7, "week-streak", "🔥"],
        [30, "month-streak", "🌋"],
      ].map(([n, id, icon]) =>
        badge(
          id,
          `${n} Day Streak`,
          icon,
          `Keep an active streak of ${n} days by finishing a mission each day.`,
          streak,
          n,
        ),
      ),
    ];
  },
};
