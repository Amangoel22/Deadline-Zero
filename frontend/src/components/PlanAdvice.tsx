import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTasks } from "../context/TaskContext";
import { useRoutine } from "../context/RoutineContext";
import { dayKey, localDay } from "../utils/workday";
import api from "../lib/api";

type Advice = {
  issues: { taskId: string; largest: number; partial?: boolean }[];
  recovery: { taskId: string; date: string; startTime: string }[];
};
export function useAdvice(enabled: boolean, clock: string) {
  const { tasks } = useTasks();
  const { routine } = useRoutine();
  const [advice, set] = useState<Advice>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    api
      .get("/plan/advice")
      .then((r) => {
        if (live) {
          set(r.data.data);
          fail(false);
        }
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [enabled, tasks, routine, clock]);
  return { advice, failed };
}

export function Risks({ advice, today }: { advice?: Advice; today: string }) {
  const { tasks, refresh } = useTasks();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const horizon = localDay(today);
  horizon.setDate(horizon.getDate() + 6);
  return (
    <>
      {tasks.map((task) => {
        const issue = advice?.issues.find((i) => i.taskId === task.id);
        const due = task.deadline?.slice(0, 10);
        const after = due && task.plannedFor > due;
        if (
          task.status === "completed" ||
          (!issue && !after) ||
          (task.plannedFor < today && task.plannedFor)
        )
          return null;
        const total = parseInt(task.duration);
        const n = issue?.largest;
        const partial = issue?.partial && !after;
        const risk = after || (!partial && due && due <= dayKey(horizon));
        async function split() {
          if (
            !confirm(
              "Create two separate tasks of " +
                n +
                " and " +
                (total - n) +
                " minutes? Each keeps the original deadline and earns its own mission reward.",
            )
          )
            return;
          setBusy(true);
          setError("");
          try {
            const res = await api.post("/tasks/" + task.id + "/split", {
              total,
              minutes: n,
            });
            await refresh();
            if (res.data.data?.failed)
              setError("Split saved. Rebuild your plan to refresh times.");
          } catch {
            setError(
              "Couldn’t confirm the split. Refresh before trying again.",
            );
          } finally {
            setBusy(false);
          }
        }
        return (
          <section
            key={task.id}
            className="rounded-2xl border border-amber-300/25 bg-amber-300/5 p-5 space-y-3"
          >
            <h2 className="font-semibold break-words">
              {risk
                ? "Deadline at risk"
                : partial
                  ? "Start part of this task today"
                  : "No time block fits"}{" "}
              · {task.title}
            </h2>
            <p className="text-sm text-neutral-300">
              {after
                ? "Your work date is after the deadline of " + due + "."
                : partial
                  ? "The full task is planned for " + task.plannedFor + "."
                  : "This task needs " +
                    total +
                    " uninterrupted minutes" +
                    (risk ? " by " + due : " within the next seven days") +
                    ". The largest available block is " +
                    (n || 0) +
                    " minutes."}{" "}
              {risk
                ? "Consider moving other work or revising the deadline."
                : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              {n > 0 && n < total && (
                <button
                  disabled={busy}
                  className="action-primary"
                  onClick={split}
                >
                  Split into {n} + {total - n} min
                </button>
              )}
              <Link
                className="action-secondary"
                to="/tasks"
                state={{ edit: task.id }}
              >
                Edit task
              </Link>
              <Link className="action-secondary" to="/settings">
                Adjust hours
              </Link>
            </div>
            {error && <p role="alert">{error}</p>}
          </section>
        );
      })}
    </>
  );
}

const minute = (s: string) =>
  Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
export function NextAction({
  now,
  finished = false,
  onStart,
}: {
  now: Date;
  finished?: boolean;
  onStart?: () => void;
}) {
  const { tasks } = useTasks();
  const { routine } = useRoutine();
  if (!routine) return null;
  const today = dayKey(now, routine.timezone);
  const clock = now
    .toLocaleTimeString("en-GB", {
      timeZone: routine.timezone,
      hourCycle: "h23",
    })
    .slice(0, 5);
  const block = routine.commitments
    .filter(
      (c) =>
        c.daysOfWeek.includes(localDay(today).getDay()) && c.endTime > clock,
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
  const left = block ? minute(block.startTime) - minute(clock) : Infinity;
  if (!finished && left > 15) return null;
  const available = tasks
    .filter(
      (t) =>
        t.status !== "completed" &&
        (t.plannedFor
          ? t.plannedFor === today && (!t.slotEnd || t.slotEnd > clock)
          : !t.deadline || t.deadline.slice(0, 10) >= today),
    )
    .sort((a, b) => (a.slotStart || "z").localeCompare(b.slotStart || "z"));
  const next =
    left <= 15
      ? available.find((t) => parseInt(t.duration) <= left)
      : available.find((t) => t.slotStart);
  return (
    <section className="rounded-2xl border border-primary/25 bg-primary/5 p-5 space-y-3">
      <h2 className="font-semibold break-words">
        {left <= 15
          ? block.title +
            (left > 0
              ? " starts in " + left + " min"
              : " is in progress until " + block.endTime)
          : "Up next"}
      </h2>
      {next ? (
        <>
          <p className="break-words">
            {next.title} · {next.duration}
            {left > 15 && next.slotStart > clock
              ? " · Starts at " + next.slotStart
              : ""}
          </p>
          <Link
            onClick={onStart}
            className="action-primary"
            to={"/mission?task=" + next.id}
          >
            {left > 15 && next.slotStart > clock
              ? "Review next mission"
              : "Start next mission"}
          </Link>
        </>
      ) : (
        <p>
          {left <= 0
            ? "Keep this time free for your commitment."
            : left <= 15
              ? "No short task fits. Take a break before your commitment."
              : available.length
                ? "Review the remaining tasks and adjust your plan."
                : "No more sessions scheduled today. Take a break or review your week."}
        </p>
      )}
    </section>
  );
}
