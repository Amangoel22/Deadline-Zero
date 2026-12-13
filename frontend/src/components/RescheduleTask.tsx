import { useState } from "react";
import { useTasks, type Task } from "../context/TaskContext";
import api from "../lib/api";

export default function RescheduleTask({
  suggestion,
  task,
  today,
  disabled = false,
  onSaved,
}: {
  suggestion?: { date: string; startTime: string };
  task: Task;
  today: string;
  disabled?: boolean;
  onSaved?: (date: string, planningFailed: boolean) => void;
}) {
  const { refresh } = useTasks();
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState(
    task.plannedFor && task.plannedFor > today ? task.plannedFor : today,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  if (!editing)
    return (
      <div className="space-y-2">
        {suggestion && (
          <p className="text-sm text-primary">
            Suggested · {suggestion.date} at {suggestion.startTime}
          </p>
        )}
        <button
          className="action-secondary"
          disabled={disabled}
          onClick={() => {
            setDate(
              suggestion?.date ||
                (task.plannedFor > today ? task.plannedFor : today),
            );
            setError(false);
            setEditing(true);
          }}
        >
          {task.plannedFor ||
          (task.deadline && task.deadline.slice(0, 10) < today)
            ? "Reschedule"
            : "Choose work date"}
        </button>
      </div>
    );
  return (
    <form
      className="flex flex-wrap items-end gap-2 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        if (saving || disabled) return;
        setSaving(true);
        setError(false);
        try {
          const response = await api.post("/tasks/" + task.id + "/reschedule", {
            date,
          });
          await refresh();
          onSaved?.(date, !!response.data.data.planningFailed);
          setEditing(false);
        } catch {
          setError(true);
        } finally {
          setSaving(false);
        }
      }}
    >
      <label>
        Work date
        <input
          required
          className="block mt-1 rounded-xl bg-white/5 border border-white/20 px-3 h-11"
          type="date"
          min={today}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      <button className="action-primary" disabled={saving || disabled}>
        {saving ? "Saving…" : "Confirm date"}
      </button>
      <button
        type="button"
        className="action-secondary"
        disabled={saving}
        onClick={() => {
          setEditing(false);
          setError(false);
        }}
      >
        Cancel
      </button>
      <p className="w-full text-neutral-400">
        The deadline stays the same. The planner will look for an available
        time.
      </p>
      {error && (
        <p role="alert" className="text-amber-300">
          Couldn’t reschedule. Check the date and whether the mission is active.
        </p>
      )}
    </form>
  );
}
