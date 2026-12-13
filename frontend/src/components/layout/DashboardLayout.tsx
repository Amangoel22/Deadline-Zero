import AchievementNotice from "../analytics/AchievementNotice";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

export default function DashboardLayout() {
  const { pathname } = useLocation();
  return (
    <div className="flex h-dvh bg-background text-foreground overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar />
        <AchievementNotice />
        <main
          key={pathname}
          className="flex-1 overflow-y-auto overflow-x-hidden p-6 md:p-10"
        >
          <div className="max-w-6xl mx-auto w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
