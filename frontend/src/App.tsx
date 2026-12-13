import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import Landing from "./pages/Landing";
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
import Dashboard from "./pages/Dashboard";
import Tasks from "./pages/Tasks";
const Calendar = lazy(() => import("./pages/Calendar"));
const Mission = lazy(() => import("./pages/Mission"));
import Analytics from "./pages/Analytics";
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));

import DashboardLayout from "./components/layout/DashboardLayout";

import { Session } from "./context/Session";
const Reset = lazy(() => import("./pages/Reset"));
export default function App() {
  return (
    <Router>
      <Suspense fallback={<p className="p-6">Loading…</p>}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/reset" element={<Reset />} />
          <Route element={<Session />}>
            <Route path="/onboarding" element={<Onboarding />} />

            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/tasks" element={<Tasks />} />
              <Route path="/calendar" element={<Calendar />} />
              <Route path="/mission" element={<Mission />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
          </Route>
          <Route
            path="*"
            element={
              <main className="p-12">
                Page not found.{" "}
                <a className="underline" href="/">
                  Go home
                </a>
              </main>
            }
          />
        </Routes>
      </Suspense>
    </Router>
  );
}
