import { useAccount } from "../../context/Session";
import { Link, useLocation } from "react-router-dom";
import { Star, Flame } from "lucide-react";

import { Button } from "@/components/ui/button";

import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import Sidebar from "./Sidebar";
import { Menu } from "lucide-react";

import { useEffect, useState } from "react";
import { getUserStats } from "../../lib/user.service";
export default function Navbar() {
  const account = useAccount();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location]);
  const [stats, setStats] = useState<{
    xp: number;
    streak: number;
    level: number;
    nextLevelXP: number;
  }>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getUserStats();
        setStats(data);
      } catch {
        setStats(null);
      }
    };

    load();
    window.addEventListener("stats-changed", load);
    return () => window.removeEventListener("stats-changed", load);
  }, []);
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  return (
    <header className="h-16 border-b border-white/5 bg-background/80 backdrop-blur-md flex items-center justify-between px-6 sticky top-0 z-10">
      <div className="flex items-center gap-4">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              aria-label="Open navigation"
              variant="ghost"
              size="icon"
              className="md:hidden -ml-2 text-muted-foreground hover:text-foreground"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent
            aria-label="Workspace navigation"
            side="left"
            className="p-0 w-[240px] border-r-white/10 bg-sidebar"
          >
            <Sidebar mobile />
          </SheetContent>
        </Sheet>

        <span className="sm:hidden font-semibold tracking-tight">
          Deadline Zero
        </span>
        <h2 className="hidden sm:block text-sm text-neutral-400">
          {getGreeting()},{" "}
          <span className="font-medium text-white">
            {account.name.split(" ")[0].slice(0, 24)}
          </span>
        </h2>
      </div>
      <div className="flex items-center gap-5">
        {stats && (
          <div className="hidden sm:flex items-center gap-5 text-xs text-neutral-300">
            <span className="flex items-center gap-2">
              <Flame size={15} className="text-orange-300" />
              {stats.streak} day streak
            </span>
            <span className="flex items-center gap-2">
              <Star size={15} className="accent" />
              Level {stats.level}
            </span>
            <div className="hidden lg:block w-28">
              <span>
                {stats.xp} / {stats.nextLevelXP} XP
              </span>
              <div className="mt-1 h-1 bg-white/10 rounded">
                <div
                  style={{
                    width:
                      Math.min(100, (100 * stats.xp) / stats.nextLevelXP) + "%",
                  }}
                  className="bg-primary h-full rounded"
                />
              </div>
            </div>
          </div>
        )}
        <Link
          aria-label="Profile"
          to="/profile"
          className="grid place-items-center rounded-full bg-primary/10 text-primary font-semibold size-9"
        >
          {account.name.slice(0, 1)}
        </Link>
      </div>
    </header>
  );
}
