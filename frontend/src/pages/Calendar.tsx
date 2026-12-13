import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTasks } from "../context/TaskContext";
import { useRoutine } from "../context/RoutineContext";
import {
  dayKey,
  localDay,
  dueLabel,
  daySchedule,
  scheduledOn,
} from "../utils/workday";

export default function Calendar() {
  const { tasks, loading, error, refresh } = useTasks();
  const { routine } = useRoutine();
  const today = dayKey(new Date(), routine?.timezone);
  const [selected, select] = useState(today);
  const current = localDay(selected);
  const start = localDay(selected);
  start.setDate(1);
  const change = (delta: number) => {
    const next = new Date(start);
    next.setMonth(next.getMonth() + delta);
    select(dayKey(next));
  };
  const open = tasks.filter((t) => t.status !== "completed");
  const due = (key: string) =>
    open.filter((t) => t.deadline?.slice(0, 10) === key);
  const scheduled = daySchedule(open, selected);
  const days = Array.from({ length: 42 }, (_, i) => {
    const date = new Date(start);
    date.setDate(i - start.getDay() + 1);
    return date;
  });
  const blocks =
    routine?.commitments
      .filter((c) => c.daysOfWeek.includes(current.getDay()))
      .sort((a, b) => a.startTime.localeCompare(b.startTime)) || [];
  if (loading) return <p>Loading calendar…</p>;
  if (error)
    return (
      <button className="action-secondary" onClick={refresh}>
        Couldn’t load deadlines. Retry
      </button>
    );
  return (
    <section className="space-y-6">
      <header className="flex justify-between items-center">
        <h1 className="font-semibold text-3xl">Calendar</h1>
        <button
          className="rounded-xl border px-4 py-2 text-sm"
          onClick={() => select(today)}
        >
          Today
        </button>
      </header>
      <div className="grid xl:grid-cols-[3fr_2fr] gap-6">
        <div className="rounded-2xl bg-white/[.03] border border-white/10 p-2 sm:p-5">
          <header className="flex justify-between items-center pb-4">
            <button
              aria-label="Previous month"
              className="action-icon"
              onClick={() => change(-1)}
            >
              <ChevronLeft />
            </button>
            <h2 className="font-semibold">
              {start.toLocaleDateString(undefined, {
                month: "long",
                year: "numeric",
              })}
            </h2>
            <button
              aria-label="Next month"
              className="action-icon"
              onClick={() => change(1)}
            >
              <ChevronRight />
            </button>
          </header>
          <div className="grid grid-cols-7 gap-y-1 text-center text-sm">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <span className="text-xs text-neutral-400 pb-2" key={d}>
                {d}
              </span>
            ))}
            {days.map((d) => {
              const key = dayKey(d),
                count = due(key).length,
                sessions = open.filter((t) => scheduledOn(t, key)).length;
              return (
                <button
                  className={
                    "rounded-xl relative h-12 sm:h-16 hover:bg-white/10 " +
                    (key === today ? "ring-1 ring-inset ring-lime-300 " : "") +
                    (d.getMonth() !== current.getMonth()
                      ? "text-neutral-500"
                      : "")
                  }
                  aria-pressed={selected === key}
                  onClick={() => select(key)}
                  key={key}
                  aria-label={
                    key + ", " + sessions + " scheduled, " + count + " due"
                  }
                >
                  {d.getDate()}
                  <span className="absolute bottom-1 inset-x-0 flex justify-center gap-1">
                    {sessions > 0 && (
                      <span className="w-3 h-1.5 rounded-sm bg-current" />
                    )}
                    {count > 0 && (
                      <span className="size-1.5 rounded-full bg-current" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-neutral-400 mt-4 px-2">
            A bar marks scheduled work. A dot marks a deadline.
          </p>
        </div>
        <div className="space-y-4 p-2">
          <h2 className="text-xl font-semibold">
            {current.toLocaleDateString(undefined, {
              weekday: "long",
              month: "short",
              day: "numeric",
            })}
          </h2>
          {blocks.map((c, i) => (
            <div
              key={i}
              className="border-l-2 border-indigo-300 pl-3 break-words"
            >
              <p className="text-sm text-neutral-400">
                {c.startTime} – {c.endTime}
              </p>
              {c.title}
            </div>
          ))}
          <h3 className="font-medium">Scheduled work</h3>
          {!scheduled.length && (
            <p className="text-neutral-400">No sessions scheduled.</p>
          )}
          {scheduled.map((t) => (
            <Link
              key={t.id}
              to={"/mission?task=" + t.id}
              className="block border-l-2 border-primary pl-3 break-words"
            >
              <span className="block text-sm text-neutral-300">
                {t.slotStart} – {t.slotEnd}
              </span>
              {t.title}
            </Link>
          ))}
          <h3 className="font-medium">Deadlines</h3>
          {!due(selected).length && (
            <p className="text-neutral-400">No tasks due.</p>
          )}
          {due(selected).map((t) => (
            <Link
              key={t.id}
              to={"/mission?task=" + t.id}
              className="block border-t border-white/10 py-3 break-words"
            >
              {t.title}
              <span className="block text-sm text-neutral-400 mt-1">
                {dueLabel(t.deadline, today)} · {t.duration}
              </span>
            </Link>
          ))}
          <Link
            className="action-primary"
            to="/tasks"
            state={{ create: true, date: selected }}
          >
            Add task due this day
          </Link>
        </div>
      </div>
    </section>
  );
}
