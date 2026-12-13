import { useAdvice, Risks, NextAction } from "../components/PlanAdvice";
import RescheduleTask from "../components/RescheduleTask";
import { Orbit } from "../components/Brand";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Plus, Clock3, CheckCircle2 } from "lucide-react";
import { useTasks } from "../context/TaskContext";
import { useRoutine } from "../context/RoutineContext";
import { dayKey, dueLabel, freeMinutes, daySchedule } from "../utils/workday";
import api from "../lib/api";

type Slot = {
  taskId: string;
  title: string;
  startTime: string;
  endTime: string;
};
type Plan = { schedule: Slot[]; mode: string };
const action = "action-primary";
const panel = "rounded-2xl border border-white/10 bg-white/[.025] p-5 md:p-7";
const label =
  "text-xs font-semibold uppercase tracking-widest text-neutral-400";
export default function Dashboard({ preview }: { preview?: Plan }) {
  const { tasks, loading, error, refresh } = useTasks();
  const {
    routine,
    loading: loadingRoutine,
    error: routineError,
    fetchRoutine,
  } = useRoutine();
  const [now, setNow] = useState(new Date());
  const [active, setActive] = useState<{
    task: { id: string; title: string };
  }>();
  const [problem, setProblem] = useState("");
  const [building, setBuilding] = useState(false);
  const [ai, setAI] = useState(false);
  const today = dayKey(now, routine?.timezone);
  const [emptyDay, setEmptyDay] = useState("");
  const [notice, setNotice] = useState("");
  const clock = now
    .toLocaleTimeString("en-GB", {
      timeZone: routine?.timezone,
      hourCycle: "h23",
    })
    .slice(0, 5);
  const { advice, failed } = useAdvice(
    !preview && !!routine && !loading,
    clock,
  );
  const open = tasks.filter(
    (t) => t.status !== "completed" && t.id !== active?.task.id,
  );
  const missed = open.filter((t) =>
    t.plannedFor
      ? t.plannedFor < today ||
        (t.plannedFor === today && t.slotEnd && t.slotEnd <= clock)
      : t.deadline && t.deadline.slice(0, 10) < today,
  );
  const later = open
    .filter((t) => t.plannedFor > today)
    .sort((a, b) =>
      (a.plannedFor + (a.slotStart || "")).localeCompare(
        b.plannedFor + (b.slotStart || ""),
      ),
    );
  const excluded = new Set([...missed, ...later]);
  const eligible = open.filter((t) => !excluded.has(t));
  const scheduled = daySchedule(eligible, today, clock);
  const plan =
    preview ||
    (scheduled.length || emptyDay === today
      ? {
          mode: scheduled[0]?.planMode,
          schedule: scheduled.map((t) => ({
            taskId: t.id,
            title: t.title,
            startTime: t.slotStart,
            endTime: t.slotEnd,
          })),
        }
      : null);
  const waiting = !preview && open.length > 0 && !eligible.length;
  const deadlines = open
    .filter((t) => t.deadline)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const next = plan?.schedule[0];
  useEffect(() => {
    if (preview) return;
    let cancelled = false;
    api
      .get("/missions/active")
      .then((r) => {
        if (!cancelled) setActive(r.data.data);
      })
      .catch(() => {
        if (!cancelled)
          setProblem(
            "Could not check your current mission. Open Mission Center to retry.",
          );
      });
    const tick = () => setNow(new Date());
    window.addEventListener("focus", tick);
    const timer = setInterval(tick, 15000);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", tick);
      clearInterval(timer);
    };
  }, [preview]);
  async function build() {
    setBuilding(true);
    setProblem("");
    try {
      const { data } = await api.post("/plan", { ai }, { timeout: 20000 });
      const result = data.data;
      if (
        !Array.isArray(result?.schedule) ||
        result.schedule.some(
          (s: Slot) =>
            !s?.startTime || !s.endTime || !open.some((t) => t.id === s.taskId),
        )
      )
        throw Error();
      setEmptyDay(result.schedule.length ? "" : today);
      setNotice("");
      await refresh();
    } catch {
      setProblem(
        "We couldn’t build your plan. Check your connection and try again in a minute.",
      );
    } finally {
      setBuilding(false);
    }
  }
  if (error || routineError)
    return (
      <button
        className="action-secondary"
        onClick={() => {
          refresh();
          fetchRoutine();
        }}
      >
        Couldn’t load your day. Retry
      </button>
    );
  if (loading || loadingRoutine) return <p role="status">Loading your day…</p>;
  const mins = routine ? freeMinutes(routine, now) : 0;
  return (
    <div className="today space-y-6 pb-10">
      <header className="flex flex-wrap gap-4 items-center justify-between">
        <div>
          <p className={label}>
            {now.toLocaleDateString(undefined, {
              timeZone: routine?.timezone,
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          <h1 className="text-3xl font-semibold mt-2">
            Today<span className="accent">.</span>
          </h1>
        </div>
        <Link
          to="/tasks"
          state={{ create: true }}
          className="flex items-center gap-2 text-sm rounded-xl border border-white/15 px-4 py-2"
        >
          <Plus size={16} />
          New task
        </Link>
      </header>
      {!preview && !active && <NextAction now={now} />}
      <section
        className={
          panel +
          " bg-gradient-to-br from-indigo-500/15 to-transparent space-y-4"
        }
      >
        <Orbit />
        <p className={label}>
          {active ? "In progress" : next ? "Up next" : "Daily plan"}
        </p>
        <h2 className="text-2xl md:text-4xl font-semibold tracking-tight break-words">
          {active?.task?.title ||
            next?.title ||
            (!routine
              ? "Set your working hours"
              : !open.length
                ? tasks.length
                  ? "All caught up"
                  : "What do you want to finish?"
                : waiting
                  ? missed.length
                    ? "Choose a new work date"
                    : "Work planned for later"
                  : plan
                    ? "No remaining time slot fits"
                    : "Plan your focus time")}
        </h2>
        <p className="text-neutral-300">
          {active
            ? "Continue your current focus session."
            : next
              ? next.startTime +
                " – " +
                next.endTime +
                " · " +
                (plan?.mode === "ai"
                  ? "AI ranking"
                  : plan?.mode === "fallback"
                    ? "AI unavailable · local ranking"
                    : "Local ranking")
              : !routine
                ? "Choose when you’re available so sessions fit around your commitments."
                : !open.length
                  ? "Add a task and estimate how long it will take."
                  : waiting
                    ? "No tasks are available for today’s plan."
                    : plan
                      ? "Adjust an estimate, edit your hours or start a task manually."
                      : open.length +
                        " open · " +
                        Math.floor(mins / 60) +
                        "h " +
                        (mins % 60) +
                        "m available today"}
        </p>
        {active ? (
          <Link className={action} to="/mission">
            Resume mission <ArrowRight size={16} />
          </Link>
        ) : !routine ? (
          <Link className={action} to="/onboarding">
            Set up routine
          </Link>
        ) : !open.length ? (
          <Link className={action} to="/tasks" state={{ create: true }}>
            {tasks.length ? "Add a task" : "Add your first task"}
          </Link>
        ) : waiting && !later.length ? null : (
          <>
            <div className="flex items-center flex-wrap gap-4">
              {next ? (
                <Link className={action} to={"/mission?task=" + next.taskId}>
                  Start Mission <ArrowRight size={16} />
                </Link>
              ) : (
                plan && (
                  <Link className={action} to="/mission">
                    Choose a task
                  </Link>
                )
              )}
              <button
                disabled={building}
                className={plan ? "action-secondary" : action}
                onClick={build}
              >
                {building
                  ? "Scheduling…"
                  : plan || later.length
                    ? "Rebuild plan"
                    : "Build plan"}
              </button>
            </div>
            <label className="flex items-start gap-2 text-xs text-neutral-400">
              <input
                type="checkbox"
                checked={ai}
                onChange={(e) => setAI(e.target.checked)}
              />
              Use Gemini to rank tasks using priorities, durations and time to
              deadlines
            </label>
          </>
        )}
        {problem && (
          <p role="alert" className="text-amber-300">
            {problem}
          </p>
        )}
      </section>
      {notice && (
        <p role="status" className="text-primary">
          {notice}
        </p>
      )}
      {failed && (
        <p role="alert">
          Couldn’t load planning suggestions. Your saved schedule is still
          available.
        </p>
      )}
      {!preview && routine && <Risks advice={advice} today={today} />}
      {!preview &&
        routine &&
        [missed, later].map(
          (rows, i) =>
            rows.length > 0 && (
              <section key={i} className={panel}>
                <h2 className="font-semibold">
                  {i ? "Planned for later" : "Missed tasks"} · {rows.length}
                </h2>
                {!i && (
                  <p className="text-sm text-neutral-300 mt-2">
                    Would you like to reschedule? These tasks stay out of your
                    plan until you choose a work date.
                  </p>
                )}
                {rows.map((t) => (
                  <div
                    key={t.id}
                    className="mt-4 pt-4 border-t border-white/10 flex items-center flex-wrap gap-3 justify-between"
                  >
                    <div className="min-w-0">
                      <h3 className="font-medium break-words">{t.title}</h3>
                      <p className="text-sm text-neutral-400">
                        {t.plannedFor
                          ? (i ? "Work date · " : "Missed · ") +
                            t.plannedFor +
                            (t.slotEnd
                              ? i
                                ? " · " + t.slotStart + " – " + t.slotEnd
                                : " at " + t.slotEnd
                              : "")
                          : dueLabel(t.deadline, today)}
                      </p>
                    </div>
                    <RescheduleTask
                      suggestion={advice?.recovery.find(
                        (s) => s.taskId === t.id,
                      )}
                      task={t}
                      today={today}
                      disabled={building}
                      onSaved={(date, failed) => {
                        setEmptyDay("");
                        setNotice(
                          failed
                            ? "Work date saved. Rebuild your plan to find a time."
                            : date === today
                              ? "Work date saved. Check today’s schedule for availability."
                              : "Work date saved for " + date + ".",
                        );
                      }}
                    />
                  </div>
                ))}
              </section>
            ),
        )}
      <div className="grid lg:grid-cols-2 gap-5">
        <section className={panel}>
          <h2 className="flex gap-2 font-semibold mb-4">
            <Clock3 size={20} />
            Today’s schedule
          </h2>
          {plan?.schedule.length ? (
            plan.schedule.map((s) => (
              <Link
                key={s.taskId}
                className="block border-t border-white/10 py-4 break-words hover:underline"
                to={"/mission?task=" + s.taskId}
              >
                <span className="text-indigo-300 tabular-nums text-sm mr-4">
                  {s.startTime} – {s.endTime}
                </span>
                {s.title}
              </Link>
            ))
          ) : (
            <p className="text-neutral-400 text-sm">
              {waiting
                ? "No sessions scheduled."
                : plan
                  ? "No sessions scheduled."
                  : "Build a plan to schedule your open tasks."}
            </p>
          )}
          {routine && (
            <Link className="action-secondary mt-5" to="/settings">
              Edit availability
            </Link>
          )}
        </section>
        <section className={panel}>
          <h2 className="font-semibold mb-4 flex items-center gap-2">
            <CheckCircle2 size={20} />
            Deadlines
          </h2>
          {!deadlines.length && (
            <p className="text-neutral-400 text-sm">No open deadlines</p>
          )}
          {deadlines.slice(0, 5).map((t) => (
            <Link
              key={t.id}
              to={"/mission?task=" + t.id}
              className="flex justify-between gap-3 border-t border-white/10 py-4 text-sm"
            >
              <span className="truncate">{t.title}</span>
              <span
                className={
                  t.deadline.slice(0, 10) <= today
                    ? "text-amber-300 shrink-0"
                    : "text-neutral-400 shrink-0"
                }
              >
                {dueLabel(t.deadline, today)}
              </span>
            </Link>
          ))}
          <Link className="action-secondary mt-5" to="/tasks">
            Manage tasks
          </Link>
        </section>
      </div>
    </div>
  );
}
