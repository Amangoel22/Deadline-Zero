import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
} from "react";
import api from "../lib/api";

export type TaskPriority = "low" | "medium" | "high" | "critical";
export type TaskCategory =
  "College" | "Coding" | "Personal" | "Health" | "Work";
export type TaskStatus = "pending" | "in-progress" | "completed";
export type TaskDifficulty = "easy" | "medium" | "hard";

export interface Task {
  id: string;
  title: string;
  deadline: string;
  priority: TaskPriority;
  duration: string;
  difficulty: TaskDifficulty;
  category: TaskCategory;
  status: TaskStatus;
  isSplit: boolean;
  notes?: string;
  createdAt: string;
  plannedFor?: string;
  slotStart?: string;
  slotEnd?: string;
  planMode?: string;
}

type Draft = Omit<Task, "id" | "createdAt">;
interface TaskContextType {
  tasks: Task[];
  loading: boolean;
  error: boolean;
  refresh: () => Promise<void>;
  addTask: (task: Draft) => Promise<void | string>;
  updateTask: (id: string, data: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
}
export function fromTask(row: {
  id: string;
  title: string;
  description?: string;
  category: string;
  status: string;
  priority: string;
  estimatedDuration?: number;
  deadline?: string;
  createdAt: string;
  plannedFor?: string;
  slotStart?: string;
  slotEnd?: string;
  planMode?: string;
}): Task {
  const category = row.category.toLowerCase();
  return {
    id: row.id,
    title: row.title,
    category: (category[0].toUpperCase() + category.slice(1)) as TaskCategory,
    deadline: row.deadline || "",
    priority: row.priority.toLowerCase() as TaskPriority,
    duration: (row.estimatedDuration || 30) + " min",
    status: row.status.toLowerCase().replace("_", "-") as TaskStatus,
    notes: row.description || "",
    difficulty: "medium",
    isSplit: false,
    createdAt: row.createdAt,
    plannedFor: row.plannedFor,
    slotStart: row.slotStart,
    slotEnd: row.slotEnd,
    planMode: row.planMode,
  };
}
function payload(t: Partial<Task>) {
  return {
    title: t.title,
    description: t.notes,
    category: t.category?.toUpperCase(),
    priority: t.priority?.toUpperCase(),
    deadline: t.deadline === "" ? null : t.deadline,
    estimatedDuration: t.duration ? parseInt(t.duration, 10) : undefined,
    status: t.status?.toUpperCase().replace("-", "_"),
  };
}
export const TaskContext = createContext<TaskContextType | undefined>(
  undefined,
);
export function TaskProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const seq = React.useRef(0);
  async function refresh() {
    const current = ++seq.current;
    setLoading(true);
    setError(false);
    try {
      const rows = [];
      for (let offset = 0; ; offset += 100) {
        const batch = (await api.get("/tasks", { params: { offset } })).data
          .data;
        if (seq.current !== current) return;
        rows.push(...batch);
        if (batch.length < 100) break;
      }
      setTasks(rows.filter((t) => t.status !== "CANCELLED").map(fromTask));
    } catch {
      if (seq.current === current) setError(true);
    } finally {
      if (seq.current === current) setLoading(false);
    }
  }
  useEffect(() => {
    refresh();
    return () => {
      seq.current++;
    };
  }, []);
  async function addTask(task: Draft) {
    const {
      data: { data: row },
    } = await api.post("/tasks", payload(task));
    await refresh();
    if (row.planningFailed)
      return "Task saved. Automatic planning failed. Rebuild your plan on the dashboard.";
    if (!row.slotStart)
      return "Task saved without a time slot. Review availability and missed tasks on the dashboard.";
    return (
      "Scheduled for " +
      row.plannedFor +
      " · " +
      row.slotStart +
      " – " +
      row.slotEnd
    );
  }
  async function updateTask(id: string, data: Partial<Task>) {
    await api.patch("/tasks/" + id, payload(data));
    await refresh();
  }
  async function deleteTask(id: string) {
    await api.delete("/tasks/" + id);
    await refresh();
  }
  return (
    <TaskContext.Provider
      value={{
        tasks,
        loading,
        error,
        refresh,
        addTask,
        updateTask,
        deleteTask,
      }}
    >
      {children}
    </TaskContext.Provider>
  );
}
export function useTasks() {
  const context = useContext(TaskContext);
  if (context === undefined) {
    throw new Error("useTasks must be used within a TaskProvider");
  }
  return context;
}
