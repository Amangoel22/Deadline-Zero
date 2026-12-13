import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTasks } from "../../context/TaskContext";
import { getAchievements } from "../../lib/achievement.service";

export default function AchievementNotice() {
  const { tasks, loading, error } = useTasks();
  const { pathname } = useLocation();
  const count = tasks.filter((t) => t.status === "completed").length;
  const previous = useRef<number | null>(null);
  const [ready, setReady] = useState(0);
  useEffect(() => {
    if (loading || error) return;
    const before = previous.current;
    previous.current = count;
    if (before === null || count <= before) return;
    let live = true;
    getAchievements()
      .then((rows) => {
        if (live)
          setReady(rows.filter((a: { ready: boolean }) => a.ready).length);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [count, loading, error]);
  useEffect(() => {
    setReady(0);
  }, [pathname]);
  useEffect(() => {
    if (ready) {
      const timer = setTimeout(() => setReady(0), 9000);
      return () => clearTimeout(timer);
    }
  }, [ready]);
  return ready && pathname !== "/analytics" ? (
    <div
      role="status"
      className="fixed z-[60] bottom-6 inset-x-4 mx-auto w-fit max-w-[90vw] rounded-2xl border border-primary/30 bg-[#15181a] p-4 shadow-xl"
    >
      <Link
        to="/analytics#achievements"
        className="flex flex-wrap items-center justify-center gap-3 text-sm"
      >
        🏆 {ready} {ready === 1 ? "achievement" : "achievements"} ready to
        unlock <span className="action-primary">View</span>
      </Link>
    </div>
  ) : null;
}
