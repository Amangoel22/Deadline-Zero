import { createContext, useContext, useState, useEffect } from "react";
import { Outlet } from "react-router-dom";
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
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    api
      .get("/auth/me")
      .then((r) => {
        if (current) setUser(r.data.data);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    const change = () => {
      clearPrivateData();
      location.reload();
    };
    const channel = new BroadcastChannel("dz-session");
    channel.onmessage = (event) => {
      if (event.data !== tabId) change();
    };
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) change();
    };
    window.addEventListener("pageshow", restored);
    return () => {
      current = false;
      channel.close();
      window.removeEventListener("pageshow", restored);
    };
  }, []);
  if (failed)
    return (
      <button onClick={() => location.reload()}>
        Could not load your account. Retry
      </button>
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
  const c = new BroadcastChannel("dz-session");
  c.postMessage(tabId);
  c.close();
}
