import React, { useEffect, useState } from "react";
import { AlertCircle, CalendarClock, CheckCircle2, Sparkles } from "lucide-react";
import { aiApi } from "../api/client";

export default function PlannerPage() {
  const [targetDate, setTargetDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [workStart, setWorkStart] = useState(9);
  const [workEnd, setWorkEnd] = useState(20);
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [appliedMsg, setAppliedMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const generatePlan = async (retried = false) => {
    setLoading(true);
    setAppliedMsg("");
    setErrorMsg("");
    try {
      const data = await aiApi.planDay({
        target_date: targetDate,
        work_start_hour: Number(workStart),
        work_end_hour: Number(workEnd),
        include_weekly: true,
      });
      setPlan(data);
    } catch {
      if (!retried) {
        return generatePlan(true);
      }
      setErrorMsg("Unable to generate daily plan right now.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    generatePlan(false);
  }, []);

  const applySchedule = async () => {
    if (!plan?.suggested_schedule?.length) return;
    const blocks = plan.suggested_schedule.map((b) => ({
      task_id: b.task_id,
      scheduled_start: b.suggested_start,
      scheduled_end: b.suggested_end,
    }));
    const updated = await aiApi.applyPlan(blocks);
    setAppliedMsg(`Schedule approved and saved for ${updated.length} task(s).`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CalendarClock className="h-6 w-6 text-indigo-400" /> AI Daily & Weekly Planner
          </h1>
          <p className="text-sm text-slate-400">
            Reorganizes priorities and flags overdue items—never silently changes your commitments
          </p>
        </div>

        <button onClick={() => generatePlan(false)} disabled={loading} className="btn-primary">
          <Sparkles className="h-4 w-4" />
          {loading ? "Planning..." : "Regenerate Plan"}
        </button>
      </div>

      {/* Controls */}
      <div className="glass-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="text-xs text-slate-400 block mb-1">Target Date</label>
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="input-dark"
          />
        </div>
        <div>
          <label className="text-xs text-slate-400 block mb-1">Work Start (Hour)</label>
          <input
            type="number"
            min={5}
            max={15}
            value={workStart}
            onChange={(e) => setWorkStart(e.target.value)}
            className="input-dark"
          />
        </div>
        <div>
          <label className="text-xs text-slate-400 block mb-1">Work End (Hour)</label>
          <input
            type="number"
            min={12}
            max={23}
            value={workEnd}
            onChange={(e) => setWorkEnd(e.target.value)}
            className="input-dark"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {appliedMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {appliedMsg}
        </div>
      )}

      {/* Overdue Alert */}
      {plan?.overdue_tasks?.length > 0 && (
        <div className="glass-card border-rose-500/40 bg-rose-500/10 p-4 space-y-2">
          <p className="text-sm font-semibold text-rose-300 flex items-center gap-2">
            <AlertCircle className="h-4 w-4" /> {plan.overdue_tasks.length} Overdue Task(s)
            Prioritized
          </p>
          <div className="flex flex-wrap gap-2">
            {plan.overdue_tasks.map((t) => (
              <span
                key={t.id}
                className="rounded-lg bg-rose-950/60 border border-rose-500/30 px-2.5 py-1 text-xs text-rose-200"
              >
                {t.title} (Due {t.due_date})
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Suggested Day Schedule */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-base">Suggested Focus Schedule</h2>
            <p className="text-xs text-slate-400">{plan?.summary}</p>
          </div>
          {plan?.suggested_schedule?.length > 0 && (
            <button onClick={applySchedule} className="btn-primary text-xs">
              Approve & Apply Schedule
            </button>
          )}
        </div>

        {!plan?.suggested_schedule?.length ? (
          <p className="text-sm text-slate-400 py-6 text-center">
            No pending tasks to schedule for this day.
          </p>
        ) : (
          <div className="space-y-3">
            {plan.suggested_schedule.map((block) => (
              <div
                key={block.task_id}
                className="rounded-xl bg-obsidian-900/80 border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="text-xs font-mono text-indigo-400">
                    {new Date(block.suggested_start).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    –{" "}
                    {new Date(block.suggested_end).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    ({block.estimated_minutes}m)
                  </p>
                  <p className="font-semibold text-sm mt-0.5">{block.title}</p>
                  <p className="text-xs text-slate-400">{block.reason}</p>
                </div>
                <span className="self-start sm:self-center rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs text-indigo-300 capitalize">
                  {block.priority}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 7-Day Weekly Overview */}
      {plan?.weekly_overview && (
        <div className="glass-card p-5 space-y-4">
          <h2 className="font-semibold text-base">7-Day Weekly Roadmap</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {Object.entries(plan.weekly_overview).map(([day, items]) => (
              <div
                key={day}
                className="rounded-xl bg-obsidian-900/70 border border-slate-800 p-3 space-y-2"
              >
                <p className="text-xs font-semibold text-indigo-300">{day}</p>
                {items.length === 0 ? (
                  <p className="text-xs text-slate-500">Clear schedule</p>
                ) : (
                  items.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-lg bg-obsidian-800 px-2.5 py-1.5 text-xs truncate"
                    >
                      {t.title}
                    </div>
                  ))
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
