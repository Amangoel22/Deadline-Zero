import { useTasks } from "../context/TaskContext";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Trash2, Sun, Moon } from "lucide-react";
import {
  useRoutine,
  type Commitment,
  type Routine,
} from "../context/RoutineContext";

const field =
  "block bg-neutral-900 border border-white/15 p-3 mt-2 rounded-xl w-full min-w-0 text-white";
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const blank: Routine = {
  wakeTime: "07:00",
  sleepTime: "23:00",
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  commitments: [],
};
export default function RoutineEditor({ setup = false }: { setup?: boolean }) {
  const { routine, loading, error, fetchRoutine } = useRoutine();
  if (error)
    return (
      <button className="action-secondary" onClick={fetchRoutine}>
        Couldn’t load your routine. Retry
      </button>
    );
  if (loading) return <p>Loading routine…</p>;
  return <Editor initial={routine || blank} setup={setup} />;
}
function Editor({ initial, setup }: { initial: Routine; setup: boolean }) {
  const { refresh } = useTasks();
  const { saveRoutine } = useRoutine();
  const navigate = useNavigate();
  const [wake, setWake] = useState(initial.wakeTime);
  const [sleep, setSleep] = useState(initial.sleepTime);
  const [workStart, setWorkStart] = useState(
    initial.preferredWorkStart || initial.wakeTime,
  );
  const [workEnd, setWorkEnd] = useState(
    initial.preferredWorkEnd || initial.sleepTime,
  );
  const [customHours, setCustomHours] = useState(
    workStart !== initial.wakeTime || workEnd !== initial.sleepTime,
  );
  const [zone, setZone] = useState(initial.timezone);
  const [blocks, setBlocks] = useState<Commitment[]>(
    initial.commitments.map(({ title, startTime, endTime, daysOfWeek }) => ({
      title,
      startTime,
      endTime,
      daysOfWeek,
    })),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const patch = (i: number, v: Partial<Commitment>) =>
    setBlocks((list) => list.map((b, j) => (i === j ? { ...b, ...v } : b)));
  async function save() {
    if (wake === sleep)
      return setMessage("Choose different wake and sleep times.");
    const validEnd =
      sleep > wake
        ? workStart < workEnd && workEnd <= sleep
        : workStart < workEnd || workEnd === sleep || workEnd === "00:00";
    if (customHours && (workStart < wake || !validEnd))
      return setMessage(
        "Choose a work window within your waking hours. Sessions stop at midnight.",
      );
    for (const [i, b] of blocks.entries()) {
      if (!b.title.trim() || !b.daysOfWeek.length || b.startTime >= b.endTime)
        return setMessage(
          "Give each block a name, at least one day and an end time after its start.",
        );
      if (
        blocks
          .slice(0, i)
          .some(
            (a) =>
              a.startTime < b.endTime &&
              a.endTime > b.startTime &&
              a.daysOfWeek.some((d) => b.daysOfWeek.includes(d)),
          )
      )
        return setMessage(
          "“" +
            b.title +
            "” overlaps another commitment. Check the times and days.",
        );
    }
    setBusy(true);
    setMessage("");
    try {
      await saveRoutine({
        wakeTime: wake,
        sleepTime: sleep,
        preferredWorkStart: customHours ? workStart : wake,
        preferredWorkEnd: customHours ? workEnd : sleep,
        timezone: zone,
        commitments: blocks,
      });
      if (!setup) await refresh();
      if (setup) navigate("/dashboard", { replace: true });
      else
        setMessage(
          "Routine saved. Rebuild the plan on your dashboard to update scheduled times.",
        );
    } catch {
      setMessage(
        "Your changes couldn’t be saved. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="max-w-2xl mx-auto space-y-7 pb-8"
      onChange={() => setMessage("")}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <header>
        <p className="text-indigo-300 text-xs uppercase tracking-widest mb-3">
          {setup ? "Deadline Zero" : "Settings"}
        </p>
        <h1 className="text-3xl font-semibold">
          {setup ? "When are you available?" : "Your routine"}
        </h1>
        <p className="mt-2 text-neutral-400">
          We’ll schedule work during your waking hours, around fixed
          commitments. You can set shorter work hours below.
        </p>
      </header>
      <fieldset disabled={busy} className="space-y-5 min-w-0 text-sm">
        <div className="grid grid-cols-2 gap-4">
          <label>
            <Sun size={16} className="inline mr-2" />
            Wake up
            <input
              className={field}
              type="time"
              required
              value={wake}
              onChange={(e) => setWake(e.target.value)}
            />
          </label>
          <label>
            <Moon size={16} className="inline mr-2" />
            Sleep
            <input
              className={field}
              type="time"
              required
              value={sleep}
              onChange={(e) => setSleep(e.target.value)}
            />
          </label>
        </div>
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={customHours}
            onChange={(e) => {
              if (e.target.checked) {
                setWorkStart(wake);
                setWorkEnd(sleep);
              }
              setCustomHours(e.target.checked);
            }}
            className="size-5 accent-primary"
          />
          Set separate work hours
        </label>
        {customHours && (
          <div className="grid grid-cols-2 gap-4">
            <label>
              Work starts
              <input
                type="time"
                required
                className={field}
                value={workStart}
                onChange={(e) => setWorkStart(e.target.value)}
              />
            </label>
            <label>
              Work ends
              <input
                type="time"
                required
                className={field}
                value={workEnd}
                onChange={(e) => setWorkEnd(e.target.value)}
              />
            </label>
          </div>
        )}
        {sleep < wake && (
          <p className="text-neutral-400">
            Planning stops at midnight, even if bedtime is later.
          </p>
        )}
        <label className="block">
          Time zone
          <select
            className={field}
            value={zone}
            onChange={(e) => setZone(e.target.value)}
          >
            {Array.from(
              new Set([zone, "UTC", ...Intl.supportedValuesOf("timeZone")]),
            ).map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </label>
        <h2 className="font-semibold text-lg pt-3">Fixed commitments</h2>
        {blocks.map((b, i) => (
          <div className="p-4 bg-white/5 rounded-2xl space-y-4" key={i}>
            <div className="flex items-end gap-2">
              <label className="flex-1 min-w-0">
                Name
                <input
                  required
                  maxLength={200}
                  className={field}
                  placeholder="Class, work or gym"
                  value={b.title}
                  onChange={(e) => patch(i, { title: e.target.value })}
                />
              </label>
              <button
                type="button"
                className="action-icon"
                aria-label={"Remove block " + (i + 1)}
                onClick={() => setBlocks(blocks.filter((_, j) => j !== i))}
              >
                <Trash2 size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label>
                Start
                <input
                  type="time"
                  className={field}
                  required
                  value={b.startTime}
                  onChange={(e) => patch(i, { startTime: e.target.value })}
                />
              </label>
              <label>
                End
                <input
                  type="time"
                  className={field}
                  required
                  value={b.endTime}
                  onChange={(e) => patch(i, { endTime: e.target.value })}
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              {days.map((day, d) => (
                <button
                  key={day}
                  type="button"
                  aria-pressed={b.daysOfWeek.includes(d)}
                  className="rounded-lg bg-white/5 px-3 py-2 aria-pressed:bg-indigo-200 aria-pressed:text-black"
                  onClick={() =>
                    patch(i, {
                      daysOfWeek: b.daysOfWeek.includes(d)
                        ? b.daysOfWeek.filter((x) => x !== d)
                        : [...b.daysOfWeek, d],
                    })
                  }
                >
                  {day}
                </button>
              ))}
            </div>
          </div>
        ))}
        <button
          type="button"
          className="action-secondary"
          onClick={() =>
            setBlocks([
              ...blocks,
              {
                title: "",
                startTime: "09:00",
                endTime: "17:00",
                daysOfWeek: [1, 2, 3, 4, 5],
              },
            ])
          }
        >
          <Plus size={16} />
          Add block
        </button>
        {message && <p role="status">{message}</p>}
        <button className="action-primary w-full">
          {busy ? "Saving…" : setup ? "Save and continue" : "Save routine"}
        </button>
        {!setup && (
          <Link className="action-secondary w-full" to="/dashboard">
            Back to today
          </Link>
        )}
      </fieldset>
    </form>
  );
}
