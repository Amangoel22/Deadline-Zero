import api from "../lib/api";
import RescheduleTask from "../components/RescheduleTask";
import { useState, useRef, useEffect } from "react";
import { useLocation, Link, useNavigate } from "react-router-dom";
import { Pencil, Trash2, Plus, Check, X, Play } from "lucide-react";
import {
  useTasks,
  type Task,
  type TaskCategory,
  type TaskPriority,
} from "../context/TaskContext";
import { dayKey, dueLabel, scheduledOn } from "../utils/workday";
import { useRoutine } from "../context/RoutineContext";

const categories = ["College", "Coding", "Personal", "Health", "Work"];
const filters = [
  "Open",
  "Scheduled today",
  "Due today",
  "Overdue",
  "Due later",
  "High priority",
  "Completed",
  ...categories,
];
const rank = { critical: 4, high: 3, medium: 2, low: 1 };
const field =
  "block w-full mt-2 rounded-xl bg-neutral-900 border border-white/15 p-3 text-white";
const primary = "action-primary";
export default function Tasks() {
  const { tasks, addTask, updateTask, deleteTask, loading, error, refresh } =
    useTasks();
  const { routine } = useRoutine();
  const today = dayKey(new Date(), routine?.timezone);
  const location = useLocation();
  const navigate = useNavigate();
  const [initialDate, setInitialDate] = useState(location.state?.date);
  useEffect(() => {
    if (location.state?.create || location.state?.edit)
      navigate("/tasks", { replace: true, state: null });
  }, []);
  const [filter, setFilter] = useState("Open");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Task | "new" | null>(
    location.state?.create
      ? "new"
      : (tasks.find((t) => t.id === location.state?.edit) ?? null),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const clear = () => {
    setSearch("");
    setFilter("Open");
  };
  const visible = tasks
    .filter((t) => {
      if ((filter === "Completed") !== (t.status === "completed")) return false;
      if (
        ![t.title, t.notes]
          .join(" ")
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      )
        return false;
      const date = t.deadline?.slice(0, 10);
      if (filter === "Scheduled today") return scheduledOn(t, today);
      if (filter === "Due today") return date === today;
      if (filter === "Due later") return date > today;
      if (filter === "Overdue") return date && date < today;
      if (filter === "High priority") return rank[t.priority] >= 3;
      return !categories.includes(filter) || filter === t.category;
    })
    .sort(
      (a, b) =>
        (filter === "Scheduled today"
          ? a.slotStart.localeCompare(b.slotStart)
          : 0) ||
        rank[b.priority] - rank[a.priority] ||
        (a.deadline || "z").localeCompare(b.deadline || "z"),
    );
  async function change(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch {
      setMessage(
        "Could not save your change. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold">Tasks</h1>
        <button
          className={primary}
          onClick={() => {
            setMessage("");
            setDraft("new");
          }}
        >
          <Plus size={16} /> New Task
        </button>
      </header>
      <input
        className={field}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Search tasks"
        placeholder="Search titles and notes"
      />
      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f}
            aria-pressed={filter === f}
            onClick={() => {
              setMessage("");
              setFilter(f);
            }}
            className="rounded-full bg-white/5 px-4 py-2 text-sm text-neutral-300 aria-pressed:bg-white aria-pressed:text-black"
          >
            {f}
          </button>
        ))}
      </div>
      {message && !draft && (
        <p role="status" className="text-sm text-neutral-300">
          {message}{" "}
          <Link className="text-primary hover:underline" to="/dashboard">
            View plan
          </Link>
        </p>
      )}
      {error ? (
        <button className="action-secondary" onClick={refresh}>
          Tasks could not load. Retry
        </button>
      ) : loading ? (
        <p>Loading tasks…</p>
      ) : !visible.length ? (
        <div className="py-16 text-center space-y-4">
          <h2>
            {!tasks.length
              ? "Add your first task"
              : search || filter !== "Open"
                ? "No matching tasks"
                : "All caught up"}
          </h2>
          {search || filter !== "Open" ? (
            <button className={primary} onClick={clear}>
              Clear filters
            </button>
          ) : (
            <button className={primary} onClick={() => setDraft("new")}>
              Create task
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-white/10">
          {visible.map((t) => {
            const done = t.status === "completed";
            return (
              <article
                key={t.id}
                className="flex gap-3 py-5 items-start flex-wrap"
              >
                <button
                  className="action-icon"
                  disabled={busy}
                  aria-label={(done ? "Reopen " : "Complete ") + t.title}
                  onClick={() =>
                    change(() =>
                      updateTask(t.id, {
                        status: done ? "pending" : "completed",
                      }),
                    )
                  }
                >
                  <span className="block rounded-full border border-neutral-500 size-5">
                    {done && <Check size={18} />}
                  </span>
                </button>
                <div className="min-w-0 flex-1 basis-48">
                  <button
                    className="font-medium text-left break-words w-full hover:underline"
                    onClick={() => {
                      setMessage("");
                      setDraft(t);
                    }}
                  >
                    {t.title}
                  </button>
                  <p className="text-neutral-400 text-sm mt-2 flex gap-3 flex-wrap">
                    <span
                      className={
                        rank[t.priority] > 2
                          ? "text-amber-300 capitalize"
                          : "capitalize"
                      }
                    >
                      {t.priority}
                    </span>
                    {t.category} · {t.duration}
                    <span
                      className={
                        !done && t.deadline && t.deadline.slice(0, 10) < today
                          ? "text-red-300"
                          : ""
                      }
                    >
                      {dueLabel(t.deadline, today)}
                    </span>
                  </p>
                  {!done && routine && (
                    <div className="mt-3 flex flex-wrap gap-2 items-center text-sm">
                      {t.plannedFor && (
                        <span>
                          Work date · {dueLabel(t.plannedFor, today)}{" "}
                          {t.slotStart &&
                            "· " + t.slotStart + " – " + t.slotEnd}
                        </span>
                      )}
                      <RescheduleTask
                        task={t}
                        today={today}
                        onSaved={(date, failed) =>
                          setMessage(
                            failed
                              ? "Work date saved. Rebuild your plan to find a time."
                              : "Work date saved for " + date + ".",
                          )
                        }
                        disabled={busy}
                      />
                    </div>
                  )}
                  {t.notes && (
                    <p className="mt-2 text-sm text-neutral-300 line-clamp-2 break-words">
                      {t.notes}
                    </p>
                  )}
                </div>
                <div className="flex ml-auto items-center gap-2">
                  {!done && (
                    <Link
                      className="action-icon"
                      aria-label={"Focus on " + t.title}
                      to={"/mission?task=" + t.id}
                    >
                      <Play size={17} />
                    </Link>
                  )}
                  <button
                    className="action-icon"
                    aria-label={"Edit " + t.title}
                    onClick={() => {
                      setMessage("");
                      setDraft(t);
                    }}
                  >
                    <Pencil size={17} />
                  </button>
                  <button
                    className="action-icon hover:text-red-300"
                    disabled={busy}
                    aria-label={"Delete " + t.title}
                    onClick={() => {
                      if (
                        confirm(
                          "Delete “" +
                            t.title +
                            "” and its mission history permanently?",
                        )
                      )
                        change(() => deleteTask(t.id));
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {draft && (
        <Editor
          task={draft === "new" ? undefined : draft}
          initialDate={initialDate}
          busy={busy}
          message={message}
          close={() => {
            setMessage("");
            setInitialDate(null);
            setDraft(null);
          }}
          save={(data) =>
            change(async () => {
              if (draft === "new") {
                const note = await addTask(data);
                if (note) setMessage(note);
                clear();
              } else await updateTask(draft.id, data);
              setInitialDate(null);
              setDraft(null);
            })
          }
        />
      )}
    </section>
  );
}
function Editor({
  task,
  initialDate,
  busy,
  message,
  close,
  save,
}: {
  task?: Task;
  initialDate?: string;
  busy: boolean;
  message: string;
  close: () => void;
  save: (data: Omit<Task, "id" | "createdAt">) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [category, setCategory] = useState(task?.category || "Work");
  const [estimates, setEstimates] = useState<
    Record<string, { factor: number; count: number }>
  >({});
  useEffect(() => {
    api
      .get("/estimates")
      .then((r) => setEstimates(r.data.data))
      .catch(() => {});
  }, []);
  const history = estimates[category.toUpperCase()];
  const [adjusted, setAdjusted] = useState(false);
  const [duration, setDuration] = useState(
    String(parseInt(task?.duration || "45")),
  );
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="editor-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      className="m-auto w-[min(94vw,32rem)] rounded-2xl bg-neutral-950 text-white border border-white/15 backdrop:bg-black/80 max-h-[90dvh]"
    >
      <form
        className="p-6 space-y-5 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          save({
            title: String(data.get("title")).trim(),
            category: data.get("category") as TaskCategory,
            deadline: String(data.get("deadline")),
            duration: duration + " min",
            priority: data.get("priority") as TaskPriority,
            notes: String(data.get("notes")),
            status: task?.status || "pending",
            isSplit: false,
            difficulty: "medium",
          });
        }}
      >
        <header className="flex justify-between items-center">
          <h2 id="editor-title" className="text-xl font-semibold">
            {task ? "Edit task" : "New Task"}
          </h2>
          <button
            type="button"
            disabled={busy}
            className="action-icon"
            aria-label="Close editor"
            onClick={close}
          >
            <X />
          </button>
        </header>
        <label className="block">
          Task name
          <input
            required
            autoFocus
            pattern=".*\S.*"
            maxLength={200}
            className={field}
            name="title"
            placeholder="What needs to be done?"
            defaultValue={task?.title}
          />
        </label>
        <label className="block">
          Deadline (optional)
          <input
            name="deadline"
            className={field}
            type="date"
            defaultValue={
              task ? task.deadline?.slice(0, 10) : initialDate || ""
            }
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            Category
            <select
              name="category"
              className={field}
              value={category}
              onChange={(e) => setCategory(e.target.value as TaskCategory)}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select
              className={field + " capitalize"}
              name="priority"
              defaultValue={task?.priority || "medium"}
            >
              {Object.keys(rank).map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="block">
          Estimate in minutes
          <input
            type="number"
            required
            min={1}
            max={1440}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className={field}
          />
        </label>
        {history && (
          <p className="text-sm text-primary">
            Your last {history.count} {category} missions typically took{" "}
            {Math.round((history.factor - 1) * 100)}% longer than estimated.{" "}
            {!adjusted && Number(duration) > 0 && Number(duration) < 1440 && (
              <button
                className="action-secondary mt-2"
                type="button"
                onClick={() => {
                  setDuration(
                    String(
                      Math.min(
                        1440,
                        Math.ceil((Number(duration) * history.factor) / 5) * 5,
                      ),
                    ),
                  );
                  setAdjusted(true);
                }}
              >
                Use{" "}
                {Math.min(
                  1440,
                  Math.ceil((Number(duration) * history.factor) / 5) * 5,
                )}{" "}
                min
              </button>
            )}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {[15, 30, 45, 60, 90, 120].map((n) => (
            <button
              type="button"
              key={n}
              aria-pressed={duration === String(n)}
              className="rounded-lg p-2 bg-white/5 aria-pressed:bg-white/25"
              onClick={() => setDuration(String(n))}
            >
              {n === 120 ? "2 hrs" : n + "m"}
            </button>
          ))}
        </div>
        <label className="block">
          Notes
          <textarea
            name="notes"
            maxLength={4000}
            className={field}
            defaultValue={task?.notes}
          />
        </label>
        {message && (
          <p role="alert" className="text-red-300">
            {message}
          </p>
        )}
        <button className={primary + " w-full"} disabled={busy}>
          {busy ? "Saving…" : task ? "Save changes" : "Create Task"}
        </button>
      </form>
    </dialog>
  );
}
