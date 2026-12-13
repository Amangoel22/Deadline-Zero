import { useEffect, useState } from "react";
import { motion } from "motion/react";
import UnlockCelebration from "../components/analytics/UnlockCelebration";
import { getAchievements, unlockAchievement } from "../lib/achievement.service";
import {
  CheckCircle2,
  Clock,
  FolderKanban,
  Target,
  Flag,
  BarChart3,
  Flame,
  Star,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAnalytics } from "../lib/analytics.service";
import { getMissionHistory } from "../lib/history.service";
import ContributionHeatmap from "../components/analytics/ContributionHeatmap";

function focusLabel(seconds: number) {
  if (seconds < 60) return seconds + "s";
  const hours = Math.floor(seconds / 3600);
  return (hours ? hours + "h " : "") + Math.floor((seconds % 3600) / 60) + "m";
}
const DashboardCard = ({
  children,
  delay = 0,
}: {
  children: React.ReactNode;
  delay?: number;
}) => (
  <motion.div
    initial={{ opacity: 0, y: 15 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4, delay }}
  >
    <Card className="bg-white/[0.02] border-white/5 backdrop-blur-sm h-full">
      {children}
    </Card>
  </motion.div>
);

type Metrics = Record<
  | "totalTasks"
  | "completedTasks"
  | "completionRate"
  | "streak"
  | "totalFocusHours"
  | "todayCompleted"
  | "todayGoal"
  | "level"
  | "xp"
  | "nextLevelXP"
  | "missionSuccessRate",
  number
> & {
  categoryBreakdown: Record<string, number>;
  priorityBreakdown: Record<string, number>;
  timezone?: string;
  completedToday?: { id: string; title: string }[];
  totalFocusSeconds?: number;
  last30Days: { date: string; count: number }[];
};
export default function Analytics({ sample }: { sample?: Metrics }) {
  const [analytics, setAnalytics] = useState<Metrics>(sample ?? null);
  const [achievements, setAchievements] = useState<
    {
      id: string;
      title: string;
      icon: string;
      requirement: string;
      progress: number;
      target: number;
      ready: boolean;
      unlocked: boolean;
    }[]
  >([]);
  const [claiming, setClaiming] = useState("");
  const [claimError, setClaimError] = useState("");
  const [celebrate, setCelebrate] = useState<
    (typeof achievements)[number] | null
  >(null);
  useEffect(() => {
    if (
      !sample &&
      analytics &&
      achievements.length &&
      location.hash === "#achievements"
    )
      document.getElementById("achievements")?.scrollIntoView();
  }, [sample, !!analytics, achievements.length]);
  async function claim(id: string) {
    if (claiming) return;
    const badge = achievements.find((a) => a.id === id);
    if (!badge?.ready) return;
    setClaiming(id);
    setClaimError("");
    try {
      const { created } = await unlockAchievement(id);
      setAchievements((rows) =>
        rows.map((a) =>
          a.id === id ? { ...a, ready: false, unlocked: true } : a,
        ),
      );
      if (created) setCelebrate(badge);
    } catch {
      setClaimError(id);
    } finally {
      setClaiming("");
    }
  }
  const [history, setHistory] = useState<
    {
      id: string;
      task: { title: string };
      timeFocused: number;
      endedAt: string;
    }[]
  >([]);

  const [attempt, retry] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  useEffect(() => {
    if (sample) return;
    let live = true;
    const load = async <T,>(
      key: string,
      get: () => Promise<T>,
      set: (data: T) => void,
    ) => {
      try {
        const result = await get();
        if (live) set(result);
      } catch {
        if (live) setFailed((prev) => [...prev, key]);
      }
    };
    load("analytics", getAnalytics, setAnalytics);
    load("missions", getMissionHistory, setHistory);
    load("achievements", getAchievements, setAchievements);
    return () => {
      live = false;
    };
  }, [attempt, sample]);
  const recover = (name: string) => (
    <button
      className="action-secondary"
      onClick={() => {
        setFailed([]);
        retry((n) => n + 1);
      }}
    >
      Couldn’t load {name}. Retry
    </button>
  );
  if (failed.includes("analytics")) return recover("analytics");
  if (!analytics) {
    return (
      <div className="flex justify-center items-center h-[60vh] text-white/60">
        Loading analytics...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Analytics</h1>

        <p className="text-muted-foreground mt-1">
          Understand how you work and where you can improve.
        </p>
      </header>

      {/* Top Stats */}

      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 gap-5 analytics-metrics">
        <DashboardCard delay={0}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <FolderKanban className="w-4 h-4" />
              Total Tasks
            </CardTitle>
          </CardHeader>

          <CardContent>
            <p className="text-4xl font-bold">{analytics.totalTasks}</p>
          </CardContent>
        </DashboardCard>

        <DashboardCard delay={0.1}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              Completed
            </CardTitle>
          </CardHeader>

          <CardContent>
            <p className="text-4xl font-bold">{analytics.completedTasks}</p>
          </CardContent>
        </DashboardCard>

        <DashboardCard delay={0.2}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Target className="w-4 h-4 text-blue-500" />
              Completion
            </CardTitle>
          </CardHeader>

          <CardContent>
            <p className="text-4xl font-bold">{analytics.completionRate}%</p>
          </CardContent>
        </DashboardCard>

        <DashboardCard delay={0.3}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Clock className="w-4 h-4 text-yellow-500" />
              Focus time
            </CardTitle>
          </CardHeader>

          <CardContent>
            <p className="text-4xl font-bold">
              {analytics.totalFocusSeconds === undefined
                ? analytics.totalFocusHours + "h"
                : focusLabel(analytics.totalFocusSeconds)}
            </p>
          </CardContent>
        </DashboardCard>

        <DashboardCard delay={0.4}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Flame className="w-4 h-4 text-orange-500" />
              Current Streak
            </CardTitle>
          </CardHeader>

          <CardContent>
            <p className="text-4xl font-bold">{analytics.streak}</p>

            <p className="text-sm text-muted-foreground mt-2">
              {analytics.streak} Day{analytics.streak === 1 ? "" : "s"}
            </p>
          </CardContent>
        </DashboardCard>
        <DashboardCard delay={0.5}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Star className="w-4 h-4 text-yellow-400" />
              Level {analytics.level}
            </CardTitle>
          </CardHeader>

          <CardContent>
            <p className="text-4xl font-bold">{analytics.xp} XP</p>

            <div className="mt-4 h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-yellow-400"
                style={{
                  width: `${Math.min(
                    (analytics.xp / analytics.nextLevelXP) * 100,
                    100,
                  )}%`,
                }}
              />
            </div>

            <p className="text-sm text-muted-foreground mt-3">
              {analytics.xp} / {analytics.nextLevelXP} XP
            </p>
          </CardContent>
        </DashboardCard>
        <DashboardCard delay={0.6}>
          <CardHeader>
            <CardTitle>Completed today</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold">{analytics.todayCompleted}</p>
            {analytics.todayCompleted === 0 ? (
              <p className="mt-3 text-sm text-neutral-400">
                No tasks completed yet today.
              </p>
            ) : (
              <ul
                aria-label="Tasks completed today"
                className="mt-3 max-h-40 space-y-2 overflow-y-auto text-sm"
              >
                {analytics.completedToday?.map(({ id, title }) => (
                  <li key={id} className="flex items-start gap-2">
                    <CheckCircle2
                      aria-hidden="true"
                      size={16}
                      className="mt-0.5 shrink-0 text-primary"
                    />
                    <span className="min-w-0 break-words">{title}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </DashboardCard>
      </div>
      {/* Second Row */}

      <div className="grid lg:grid-cols-2 gap-6">
        <DashboardCard delay={0.4}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Category Breakdown
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            {Object.keys(analytics.categoryBreakdown).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No task data available.
              </p>
            ) : (
              Object.entries(analytics.categoryBreakdown).map(
                ([category, count]) => (
                  <div key={category}>
                    <div className="flex justify-between mb-1 text-sm">
                      <span>{category}</span>

                      <span>
                        {count} (
                        {Math.round((count / analytics.totalTasks) * 100)}
                        %)
                      </span>
                    </div>

                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-white"
                        style={{
                          width: `${
                            analytics.totalTasks === 0
                              ? 0
                              : (count / analytics.totalTasks) * 100
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ),
              )
            )}
          </CardContent>
        </DashboardCard>

        <DashboardCard delay={0.5}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flag className="w-5 h-5" />
              Priority Breakdown
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            {Object.keys(analytics.priorityBreakdown).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No task data available.
              </p>
            ) : (
              Object.entries(analytics.priorityBreakdown).map(
                ([priority, count]) => (
                  <div key={priority}>
                    <div className="flex justify-between mb-1 text-sm">
                      <span>{priority}</span>

                      <span>
                        {count} (
                        {Math.round((count / analytics.totalTasks) * 100)}
                        %)
                      </span>
                    </div>

                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-white"
                        style={{
                          width: `${
                            analytics.totalTasks === 0
                              ? 0
                              : (count / analytics.totalTasks) * 100
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ),
              )
            )}
          </CardContent>
        </DashboardCard>
      </div>

      {/* Bottom */}
      <ContributionHeatmap
        days={analytics.last30Days}
        timezone={analytics.timezone}
      />
      {!sample && (
        <DashboardCard delay={0.7}>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center justify-between gap-2">
              <span id="achievements" className="scroll-mt-10">
                🏆 Achievements
              </span>
              {achievements.length > 0 && (
                <span className="text-sm font-medium text-primary">
                  {achievements.filter((a) => a.unlocked).length} of{" "}
                  {achievements.length} unlocked
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {failed.includes("achievements") ? (
              recover("achievements")
            ) : !achievements.length ? (
              <p role="status">Loading achievements…</p>
            ) : (
              [...achievements]
                .sort((a, b) => Number(b.ready) - Number(a.ready))
                .map(
                  ({
                    id,
                    title,
                    icon,
                    requirement,
                    progress,
                    target,
                    ready,
                    unlocked,
                  }) => (
                    <article
                      key={id}
                      className={`flex flex-col gap-3 rounded-xl border p-4 ${ready ? "border-primary/40 bg-primary/5" : unlocked ? "border-yellow-500/25 bg-yellow-500/5" : "border-white/10 bg-white/[.02]"}`}
                    >
                      <h3 className="flex items-center gap-2 font-semibold">
                        <span aria-hidden="true" className="text-xl">
                          {icon}
                        </span>
                        {title}
                      </h3>
                      <p className="text-sm text-neutral-300">{requirement}</p>
                      <div className="mt-auto">
                        <div className="mb-2 flex justify-between text-xs font-medium tabular-nums">
                          <span
                            className={
                              ready
                                ? "text-primary"
                                : unlocked
                                  ? "text-yellow-300"
                                  : "text-neutral-400"
                            }
                          >
                            {ready
                              ? "Ready to unlock"
                              : unlocked
                                ? "Unlocked"
                                : "Locked"}
                          </span>
                          <span>
                            {progress} / {target}
                          </span>
                        </div>
                        <div
                          className="h-1.5 overflow-hidden rounded-full bg-white/10"
                          aria-hidden="true"
                        >
                          <div
                            className={
                              unlocked
                                ? "h-full bg-yellow-300"
                                : "h-full bg-primary"
                            }
                            style={{ width: (progress / target) * 100 + "%" }}
                          />
                        </div>
                      </div>
                      {ready && (
                        <button
                          disabled={!!claiming}
                          className="action-primary"
                          aria-label={"Unlock " + title}
                          onClick={() => claim(id)}
                        >
                          {claiming === id ? "Unlocking…" : "Unlock"}
                        </button>
                      )}
                      {claimError === id && (
                        <p role="alert" className="text-sm text-red-300">
                          Couldn't confirm the unlock. Retry or refresh your
                          progress.
                        </p>
                      )}
                    </article>
                  ),
                )
            )}
          </CardContent>
        </DashboardCard>
      )}
      {celebrate && (
        <UnlockCelebration
          key={celebrate.id}
          badge={celebrate}
          close={() => setCelebrate(null)}
        />
      )}
      <DashboardCard delay={0.8}>
        <CardHeader>
          <CardTitle>📜 Recent Missions</CardTitle>
        </CardHeader>

        <CardContent className="space-y-3">
          {failed.includes("missions") ? (
            recover("missions")
          ) : history.length === 0 ? (
            <p className="text-muted-foreground">No completed missions yet.</p>
          ) : (
            history.map((mission) => (
              <div
                key={mission.id}
                className="flex justify-between items-center rounded-xl border border-white/5 p-4"
              >
                <div>
                  <p className="font-medium">{mission.task.title}</p>

                  <p className="text-xs text-muted-foreground">
                    {new Date(mission.endedAt).toLocaleDateString(undefined, {
                      timeZone: analytics.timezone,
                    })}{" "}
                    · {focusLabel(mission.timeFocused || 0)}
                  </p>
                </div>

                <div className="text-green-400 font-semibold">✓</div>
              </div>
            ))
          )}
        </CardContent>
      </DashboardCard>
    </div>
  );
}
