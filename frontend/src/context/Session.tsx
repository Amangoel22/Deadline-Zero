import { createContext, useContext, useState, useEffect } from "react";
import { Outlet, useLocation, Link } from "react-router-dom";
import { TaskProvider } from "./TaskContext";
import { RoutineProvider } from "./RoutineContext";
import api from "../lib/api";
const tabId = crypto.randomUUID();
type Profile = { id: string; name: string; email: string };
const User = createContext<Profile | null>(null);
export function useAccount() {
  const user = useContext(User);
  if (!user) throw Error("Session missing");
  return user;
}
export function Session() {
  const [user, setUser] = useState<Profile | null>(null);
  const { state } = useLocation();
  const [arrival] = useState(state);
  const [failed, setFailed] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current = true;
    api
      .get("/auth/me")
      .then((r) => {
        if (!current) return;
        const profile = r.data?.data;
        if (
          !profile?.id ||
          (arrival?.expectedUser && profile.id !== arrival.expectedUser)
        ) {
          setFailed(
            "The site could not verify your account. Check your browser’s session settings.",
          );
          return;
        }
        setUser(profile);
        if (arrival?.authFlow)
          window.history.replaceState(
            { ...window.history.state, usr: null },
            "",
          );
      })
      .catch((err) => {
        if (!current) return;
        if (err.response?.status === 401) {
          if (!arrival?.authFlow) {
            location.replace("/login");
            return;
          }
          setFailed(
            (arrival.authFlow === "signup"
              ? "Your account was created. "
              : "Your login was accepted. ") +
              "The browser didn’t keep the session. Check that cookies are allowed, then retry.",
          );
        } else
          setFailed(
            "Couldn’t check your session. Check your connection and retry.",
          );
      });
    const change = () => {
      clearPrivateData();
      location.reload();
    };
    const channel =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel("dz-session");
    if (channel)
      channel.onmessage = (event) => {
        if (event.data !== tabId) change();
      };
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) change();
    };
    window.addEventListener("pageshow", restored);
    return () => {
      current = false;
      channel?.close();
      window.removeEventListener("pageshow", restored);
    };
  }, [attempt, arrival]);
  if (failed)
    return (
      <main className="mx-auto mt-24 max-w-lg space-y-5 p-6">
        <h1 className="text-2xl font-semibold">Session unavailable</h1>
        <p role="alert">{failed}</p>
        <div className="flex flex-wrap gap-3">
          <button
            className="action-primary"
            onClick={() => {
              setFailed("");
              retry((n) => n + 1);
            }}
          >
            Retry session check
          </button>
          <Link className="action-secondary" to="/login" replace>
            Return to sign in
          </Link>
        </div>
      </main>
    );
  if (!user) return <p>Checking session…</p>;
  return (
    <User.Provider value={user}>
      <RoutineProvider key={user.id}>
        <TaskProvider>
          <Outlet />
        </TaskProvider>
      </RoutineProvider>
    </User.Provider>
  );
}
function clearPrivateData() {
  try {
    sessionStorage.removeItem("daily-plan");
    for (const k of Object.keys(sessionStorage))
      if (k.startsWith("focus:")) sessionStorage.removeItem(k);
  } catch {
    /* Restricted storage */
  }
}
export function notifySession() {
  clearPrivateData();
  if (typeof BroadcastChannel === "undefined") return;
  const c = new BroadcastChannel("dz-session");
  c.postMessage(tabId);
  c.close();
}
