import { useAccount } from "../context/Session";
import { useRoutine } from "../context/RoutineContext";
import { useTasks } from "../context/TaskContext";
import { Link } from "react-router-dom";
import { ArrowUpRight, Clock, KeyRound } from "lucide-react";
export default function Profile() {
  const user = useAccount();
  const { routine } = useRoutine();
  const { tasks, loading, error } = useTasks();
  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-semibold">Your profile</h1>
      <div className="rounded-3xl border bg-card p-7">
        <div className="flex items-center gap-5">
          <span className="grid size-16 shrink-0 place-items-center rounded-full bg-primary text-2xl font-semibold text-black">
            {user.name.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 break-words">
            <h2 className="text-2xl font-semibold">{user.name}</h2>
            <p className="text-muted-foreground">{user.email}</p>
          </div>
        </div>
        {!loading && !error && (
          <p className="mt-7 border-t pt-6 text-sm">
            {tasks.filter((t) => t.status === "completed").length} completed ·{" "}
            {tasks.filter((t) => t.status !== "completed").length} open tasks
          </p>
        )}
      </div>
      <Link to="/settings" className="flex gap-4 items-center border-b py-4">
        <Clock size={20} className="accent" />
        Routine{" "}
        <span className="text-sm text-muted-foreground ml-auto">
          {routine?.timezone}
        </span>
        <ArrowUpRight size={16} />
      </Link>
      <Link className="flex gap-4 items-center border-b py-4" to="/reset">
        <KeyRound size={20} className="accent" />
        Reset password <ArrowUpRight className="ml-auto" size={16} />
      </Link>
    </section>
  );
}
