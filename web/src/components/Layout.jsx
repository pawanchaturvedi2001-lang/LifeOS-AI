import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bell,
  Bot,
  CalendarClock,
  CheckSquare,
  FileText,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Settings,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { notificationsApi } from "../api/client";
import { getOfflineQueue, syncOfflineTasks } from "../utils/offlineSync";

const NAV_ITEMS = [
  { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/app/assistant", label: "AI Assistant", icon: Bot },
  { to: "/app/tasks", label: "My Tasks", icon: CheckSquare },
  { to: "/app/planner", label: "Daily Planner", icon: CalendarClock },
  { to: "/app/documents", label: "Documents", icon: FileText },
  { to: "/app/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/app/settings", label: "Settings", icon: Settings },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [offlineCount, setOfflineCount] = useState(getOfflineQueue().length);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncing, setSyncing] = useState(false);

  const loadNotifications = async () => {
    try {
      const data = await notificationsApi.list();
      setNotifications(data);
    } catch {
      // ignore if offline
    }
  };

  useEffect(() => {
    loadNotifications();
    const handleOnline = async () => {
      setIsOnline(true);
      await handleSync();
    };
    const handleOffline = () => setIsOnline(false);
    const interval = setInterval(() => {
      setOfflineCount(getOfflineQueue().length);
    }, 2000);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await syncOfflineTasks();
      setOfflineCount(getOfflineQueue().length);
    } finally {
      setSyncing(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markRead = async (id) => {
    await notificationsApi.markRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
  };

  const handleLogout = async () => {
    await logout();
    navigate("/auth");
  };

  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-800/80 bg-obsidian-900/95 px-4 py-6">
        <div className="flex items-center gap-3 px-2 mb-8">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center shadow-md shadow-indigo-500/20">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="font-bold text-base tracking-tight">LifeOS AI</p>
            <p className="text-[11px] text-slate-400">Personal Productivity OS</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-indigo-600/20 text-indigo-300 border border-indigo-500/30"
                    : "text-slate-400 hover:bg-obsidian-800 hover:text-slate-100"
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-6 pt-4 border-t border-slate-800 space-y-3">
          <div className="flex items-center justify-between px-2 text-xs">
            <span className="text-slate-400 truncate max-w-[140px]">
              {user?.full_name}
            </span>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
              {user?.preferred_language === "hi" ? "EN/HI" : "EN"}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm text-rose-400 hover:bg-rose-500/10 transition"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-20 lg:pb-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-800/80 bg-obsidian-950/85 backdrop-blur-md px-4 sm:px-8 py-3.5">
          <div className="flex items-center gap-3 lg:hidden">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold text-sm">LifeOS AI</span>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400">
            <span
              className={`h-2 w-2 rounded-full ${
                isOnline ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            {isOnline ? "Synced across Web & Mobile" : "Offline Capture Mode"}
          </div>

          <div className="flex items-center gap-3">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs text-amber-300">
                <WifiOff className="h-3.5 w-3.5" /> Offline
              </span>
            )}
            {offlineCount > 0 && (
              <button
                onClick={handleSync}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500/20 border border-indigo-500/40 px-2.5 py-1 text-xs text-indigo-300 hover:bg-indigo-500/30"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                Sync ({offlineCount})
              </button>
            )}

            <div className="relative">
              <button
                onClick={() => setShowNotifs((v) => !v)}
                aria-label="Notifications"
                className="relative rounded-xl border border-slate-800 bg-obsidian-800 p-2 text-slate-300 hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-indigo-500 text-[10px] font-bold flex items-center justify-center text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 glass-card p-3 z-40 max-h-96 overflow-y-auto">
                  <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-800">
                    <span className="text-xs font-semibold text-slate-200">
                      Notifications
                    </span>
                    <button
                      onClick={() => setShowNotifs(false)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Close
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">
                      No notifications yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => !n.is_read && markRead(n.id)}
                          className={`rounded-xl p-2.5 text-xs cursor-pointer transition ${
                            n.is_read
                              ? "bg-obsidian-900/50 text-slate-400"
                              : "bg-indigo-500/10 border border-indigo-500/30 text-slate-100"
                          }`}
                        >
                          <p className="font-semibold">{n.title}</p>
                          <p className="text-slate-400 mt-0.5">{n.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-800 bg-obsidian-900/95 backdrop-blur-md flex justify-between overflow-x-auto py-2 px-2 gap-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg text-[10px] shrink-0 ${
                isActive ? "text-indigo-400 font-semibold" : "text-slate-400"
              }`
            }
          >
            <Icon className="h-4 w-4" />
            <span>{label.split(" ")[0]}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
