import React, { useEffect, useState } from "react";
import { Activity, BarChart3, CheckCircle2, Clock, AlertTriangle } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { analyticsApi } from "../api/client";

export default function AnalyticsPage() {
  const [overview, setOverview] = useState(null);
  const [weekly, setWeekly] = useState(null);
  const [activity, setActivity] = useState([]);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    Promise.all([
      analyticsApi.overview(),
      analyticsApi.weekly(),
      analyticsApi.activity(20),
    ])
      .then(([ov, wk, act]) => {
        setOverview(ov);
        setWeekly(wk);
        setActivity(act);
      })
      .catch(() => {
        setErrorMsg("Unable to load productivity analytics.");
      });
  }, []);

  const priorityData = overview
    ? Object.entries(overview.priority_breakdown).map(([name, count]) => ({
        name: name.toUpperCase(),
        count,
      }))
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-indigo-400" /> Productivity Analytics
        </h1>
        <p className="text-sm text-slate-400">
          Live completion metrics, weekly execution chart, and activity audit trail
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-4">
          <div className="flex justify-between text-xs text-slate-400">
            <span>Completion Rate</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold mt-2">
            {overview?.completion_percentage ?? 0}%
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {overview?.completed_tasks ?? 0} of {overview?.total_tasks ?? 0} tasks
          </p>
        </div>

        <div className="glass-card p-4">
          <div className="flex justify-between text-xs text-slate-400">
            <span>Pending</span>
            <Clock className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-bold mt-2">{overview?.pending_tasks ?? 0}</p>
          <p className="text-xs text-slate-400 mt-1">Ready for focus blocks</p>
        </div>

        <div className="glass-card p-4">
          <div className="flex justify-between text-xs text-slate-400">
            <span>Overdue</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>
          <p className="text-2xl font-bold mt-2">{overview?.overdue_tasks ?? 0}</p>
          <p className="text-xs text-rose-400 mt-1">Use AI Planner to rebalance</p>
        </div>

        <div className="glass-card p-4">
          <div className="flex justify-between text-xs text-slate-400">
            <span>Weekly Score</span>
            <Activity className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="text-2xl font-bold mt-2">
            {weekly?.weekly_completion_rate ?? 0}%
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {weekly?.total_completed_this_week ?? 0} completed this week
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5 space-y-4">
          <h2 className="font-semibold text-base">Weekly Execution Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly?.days || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="day_label" stroke="#94A3B8" fontSize={12} />
                <YAxis stroke="#94A3B8" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    borderColor: "#334155",
                    borderRadius: "12px",
                  }}
                />
                <Bar dataKey="created" name="Created" fill="#6366F1" radius={[6, 6, 0, 0]} />
                <Bar
                  dataKey="completed"
                  name="Completed"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5 space-y-4">
          <h2 className="font-semibold text-base">Tasks by Priority</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} />
                <YAxis stroke="#94A3B8" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    borderColor: "#334155",
                    borderRadius: "12px",
                  }}
                />
                <Bar dataKey="count" name="Tasks" fill="#22D3EE" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Activity Timeline */}
      <div className="glass-card p-5 space-y-3">
        <h2 className="font-semibold text-base">Daily Activity History</h2>
        {activity.length === 0 ? (
          <p className="text-xs text-slate-400">No activity recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {activity.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl bg-obsidian-900/70 border border-slate-800 px-4 py-2.5 text-xs"
              >
                <div>
                  <p className="font-medium text-slate-200">{item.summary}</p>
                  <p className="text-slate-500 capitalize">
                    {item.action_type.replace(/_/g, " ")}
                  </p>
                </div>
                <span className="text-slate-400">
                  {new Date(item.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
