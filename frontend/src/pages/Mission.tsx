import { NextAction } from "../components/PlanAdvice";
import { ArrowRight, Plus } from "lucide-react";
import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTasks, fromTask, type Task } from "../context/TaskContext";
import {
  getActiveMission,
  startMission,
  finishMission,
} from "../lib/mission.service";
import MissionMode from "../components/mission/MissionMode";
import { dayKey, dueLabel, daySchedule } from "../utils/workday";
import { useRoutine } from "../context/RoutineContext";

type Active = { id: string; task: Task; startedAt: string };
const button = "action-primary";
export default function Mission() {
  const { tasks, refresh, loading, error } = useTasks();
  const { routine } = useRoutine();
  const [params, setParams] = useSearchParams();
  const [active, setActive] = useState<Active | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [result, setResult] = useState("");
  const selected = params.get("task");
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (active || selected) return;
    const tick = () => setNow(new Date());
    tick();
    const timer = window.setInterval(tick, 15000);
    return () => window.clearInterval(timer);
  }, [active, selected]);
  const today = dayKey(now, routine?.timezone);
  const clock = now
    .toLocaleTimeString("en-GB", {
      timeZone: routine?.timezone,
      hourCycle: "h23",
    })
    .slice(0, 5);
  const scheduled = daySchedule(tasks, today, clock);
  const scheduledIds = new Set(scheduled.map((t) => t.id));
  const pending = [
    ...scheduled,
    ...tasks.filter((t) => t.status !== "completed" && !scheduledIds.has(t.id)),
  ];
  const task = active?.task || pending.find((t) => t.id === selected);
  useEffect(() => {
    let live = true;
    getActiveMission()
      .then((row) => {
        if (live) {
          if (row) setActive({ ...row, task: fromTask(row.task) });
          setChecked(true);
        }
      })
      .catch(() => {
        if (live) setProblem("Couldn’t check your active mission.");
      });
    return () => {
      live = false;
    };
  }, []);
  async function begin() {
    if (!task || busy) return false;
    setBusy(true);
    setProblem("");
    try {
      const existing = await getActiveMission();
      const row = existing || (await startMission(task.id));
      setActive({ ...row, task: fromTask(row.task) });
      return true;
    } catch {
      setProblem("Couldn’t start. Check your connection and try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function end(
    action: "complete" | "interrupt",
    seconds: number,
    integrity: number,
    appendNotes?: string,
  ) {
    if (!active || busy) return;
    setProblem("");
    setBusy(true);
    try {
      const row = await finishMission(
        active.id,
        action,
        seconds,
        integrity,
        appendNotes,
      );
      if (row.planningFailed)
        setProblem(
          "Mission saved. Rebuild your plan to update the remaining work.",
        );
      try {
        sessionStorage.removeItem("focus:" + active.id);
      } catch {
        /* Storage unavailable. */
      }
      setResult(
        action === "complete"
          ? active.task.title +
              " completed · " +
              Math.floor(row.timeFocused / 60) +
              "m " +
              (row.timeFocused % 60) +
              "s focused" +
              (" · " + row.focusIntegrity + "% integrity") +
              (row.xpEarned != null ? " · +" + row.xpEarned + " XP" : "")
          : "Session ended. Your task remains open.",
      );
      setParams({}, { replace: true });
      setActive(null);
      refresh();
      window.dispatchEvent(new Event("stats-changed"));
    } catch {
      setProblem(
        "Couldn’t confirm the save. Retry or reload to check your session.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!checked || loading || error)
    return (
      <p>
        {problem || error ? (
          <button
            className="action-secondary"
            onClick={() => location.reload()}
          >
            Couldn’t load missions. Retry
          </button>
        ) : (
          "Loading missions…"
        )}
      </p>
    );
  if (result)
    return (
      <section className="space-y-6 py-12">
        <h1 className="text-3xl font-semibold break-words">{result}</h1>
        {problem && <p role="status">{problem}</p>}
        <NextAction now={new Date()} finished onStart={() => setResult("")} />
        <div className="flex flex-wrap gap-3">
          <Link className={button} to="/dashboard">
            Back to today
          </Link>
          <Link className="action-secondary" to="/analytics">
            View progress
          </Link>
        </div>
      </section>
    );
  if (task)
    return (
      <MissionMode
        key={task.id}
        task={task}
        session={active}
        busy={busy}
        problem={problem}
        begin={begin}
        onClose={() => setParams({}, { replace: true })}
        onFinish={(s) =>
          end("complete", s.focusTime, s.integrity, s.appendNotes)
        }
        onInterrupt={(s) =>
          end("interrupt", s.focusTime, s.integrity, s.appendNotes)
        }
      />
    );
  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Mission Center</h1>
        <Link to="/tasks" className={button} state={{ create: true }}>
          <Plus size={16} /> Add task
        </Link>
      </header>
      <p className="text-neutral-400">
        {selected ? "This task is no longer open. " : ""}
        {pending.length ? "Choose a task to focus on." : "No open tasks."}
      </p>
      {pending.map((t) => (
        <Link
          className="group flex justify-between gap-3 items-center rounded-2xl bg-white/5 p-5 hover:bg-white/10"
          key={t.id}
          to={"/mission?task=" + t.id}
        >
          <div className="min-w-0">
            {scheduledIds.has(t.id) && (
              <p className="text-primary text-sm mb-1">
                {t === pending[0] ? "Up next" : "Today"} · {t.slotStart} –{" "}
                {t.slotEnd}
              </p>
            )}
            <h2 className="font-semibold break-words">{t.title}</h2>
            <p className="text-neutral-400 mt-2 text-sm capitalize">
              {t.priority} · {t.duration} · {dueLabel(t.deadline, today)}
            </p>
          </div>
          <span className="action-secondary shrink-0 px-3 sm:px-5 group-hover:border-primary/50">
            Start <ArrowRight size={16} />
          </span>
        </Link>
      ))}
    </section>
  );
}
