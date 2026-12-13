import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ArrowRight,
  LayoutDashboard,
  ListChecks,
  ChartNoAxesColumn,
  Pause,
  Play,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Mark } from "../components/Brand";
import Dashboard from "./Dashboard";
import Tasks from "./Tasks";
import Analytics from "./Analytics";
import { TaskContext, type Task } from "../context/TaskContext";
import { RoutineContext } from "../context/RoutineContext";
import { dayKey } from "../utils/workday";

const views = [
  {
    icon: LayoutDashboard,
    name: "Daily plan",
    text: "Fit the important work around your calendar.",
  },
  {
    icon: ListChecks,
    name: "Tasks",
    text: "See what’s due and choose what comes next.",
  },
  {
    icon: ChartNoAxesColumn,
    name: "Analytics",
    text: "Track focus time and completed missions.",
  },
];
const noop = async () => {};
function Preview({ index }: { index: number }) {
  const tasks: Task[] = [
    "Design review",
    "Write project brief",
    "Research interviews",
    "Team check-in",
    "Portfolio update",
  ].map((title, i) => ({
    title,
    id: String(i),
    deadline: dayKey(new Date(Date.now() + i * 86400000)),
    duration: [45, 30, 60, 15, 30][i] + " min",
    priority: i < 2 ? "high" : "medium",
    status: "pending",
    isSplit: false,
    difficulty: "medium",
    category: i === 4 ? "Personal" : "Work",
    createdAt: "",
    notes: [
      "Polish the mobile layouts",
      "Share with the product team",
      "Prepare discussion guide",
      "",
      "",
    ][i],
  }));
  const plan = {
    mode: "local",
    schedule: tasks.slice(0, 4).map((t, i) => ({
      title: t.title,
      taskId: t.id,
      startTime: ["09:30", "10:30", "13:00", "15:00"][i],
      endTime: ["10:15", "11:00", "14:00", "15:15"][i],
    })),
  };
  const sample = {
    totalTasks: 32,
    completedTasks: 24,
    completionRate: 75,
    streak: 6,
    totalFocusHours: 18.5,
    todayCompleted: 4,
    completedToday: [
      "Review notes",
      "Finish report",
      "Send slides",
      "Plan tomorrow",
    ].map((title) => ({ id: title, title })),
    todayGoal: 5,
    level: 4,
    xp: 680,
    nextLevelXP: 900,
    missionSuccessRate: 86,
    categoryBreakdown: { Work: 16, Personal: 12, Health: 4 },
    priorityBreakdown: { HIGH: 14, MEDIUM: 12, LOW: 6 },
    last30Days: Array.from({ length: 30 }, (_, i) => ({
      date: dayKey(new Date(Date.now() - (29 - i) * 86400000)),
      count: (i * 7) % 5,
    })),
  };
  return (
    <RoutineContext.Provider
      value={{
        routine: {
          wakeTime: "07:00",
          sleepTime: "23:00",
          commitments: [],
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        loading: false,
        error: false,
        fetchRoutine: noop,
        saveRoutine: noop,
      }}
    >
      <TaskContext.Provider
        value={{
          tasks,
          loading: false,
          error: false,
          refresh: noop,
          addTask: noop,
          deleteTask: noop,
          updateTask: noop,
        }}
      >
        {index === 0 ? (
          <Dashboard preview={plan} />
        ) : index === 1 ? (
          <Tasks />
        ) : (
          <Analytics sample={sample} />
        )}
      </TaskContext.Provider>
    </RoutineContext.Provider>
  );
}
export default function Landing() {
  const [index, setIndex] = useState(0);
  const reduce = useReducedMotion();
  const [paused, setPaused] = useState(Boolean(reduce));
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(
      () => setIndex((i) => (i + 1) % views.length),
      7200,
    );
    return () => clearInterval(timer);
  }, [paused]);
  return (
    <div className="landing">
      <nav>
        <Link className="wordmark" to="/">
          <Mark />
          Deadline Zero
        </Link>
        <Link to="/login">Log in</Link>
        <Link className="nav-join" to="/signup">
          Get started <ArrowUpRight size={16} />
        </Link>
      </nav>
      <main>
        <div className="pitch">
          <div className="kicker">
            <span /> PERSONAL WORKSPACE
          </div>
          <h1>
            Your day,
            <br />
            <em>in focus.</em>
          </h1>
          <p>
            Turn deadlines into a daily plan. Pick one task, start a focus
            session, and see how far you’ve come.
          </p>
          <Link className="join" to="/signup">
            Plan my day <ArrowRight size={19} />
          </Link>
          <div className="tour">
            {views.map(({ icon: Icon, name, text }, i) => (
              <button
                type="button"
                key={name}
                aria-pressed={index === i}
                onClick={() => {
                  setIndex(i);
                  setPaused(true);
                }}
              >
                <Icon size={20} />
                <span>
                  <b>{name}</b>
                  <small>{text}</small>
                </span>
                <ArrowRight size={16} />
              </button>
            ))}
          </div>
        </div>
        <div className="stage">
          <div className="display">
            <div className="chrome">
              <span className="lights">● ● ●</span>
              <span>
                Deadline Zero <span className="slash">/</span>{" "}
                {views[index].name}
              </span>
              <button
                aria-label={paused ? "Play preview" : "Pause preview"}
                onClick={() => setPaused(!paused)}
              >
                {paused ? <Play size={15} /> : <Pause size={15} />}
              </button>
            </div>
            <div className="viewport" inert aria-hidden="true">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={index}
                  className="screen"
                  initial={{ opacity: 0, y: reduce ? 0 : 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: reduce ? 0 : -12 }}
                  transition={{ duration: 0.32 }}
                >
                  <Preview index={index} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
          <div className="caption">
            <span>0{index + 1} / 03</span>
            <div>
              {views.map((v, i) => (
                <i key={v.name} className={i === index ? "on" : ""} />
              ))}
            </div>
            Product preview · Sample data
          </div>
        </div>
      </main>
    </div>
  );
}
