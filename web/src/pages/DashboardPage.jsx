import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  MapPin,
  Mic,
  Send,
  Sparkles,
} from "lucide-react";
import {
  aiApi,
  analyticsApi,
  documentsApi,
  remindersApi,
  tasksApi,
} from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function DashboardPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [docs, setDocs] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [quickInput, setQuickInput] = useState("");
  const [captureResult, setCaptureResult] = useState(null);
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    try {
      const [ov, tk, dc, rm] = await Promise.all([
        analyticsApi.overview(),
        tasksApi.list(),
        documentsApi.list(),
        remindersApi.list(),
      ]);
      setOverview(ov);
      setTasks(tk);
      setDocs(dc);
      setReminders(rm);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleQuickCapture = async (e) => {
    e.preventDefault();
    if (!quickInput.trim()) return;
    const res = await aiApi.extractTask({
      text: quickInput,
      language: "auto",
      source: "ai_assistant",
      save_immediately: false,
    });
    setCaptureResult(res);
  };

  const confirmQuickTask = async () => {
    if (!captureResult?.extracted_task) return;
    const ex = captureResult.extracted_task;
    await tasksApi.create({
      title: ex.title,
      description: ex.description,
      priority: ex.priority,
      category: ex.category,
      due_date: ex.due_date,
      due_time: ex.due_time,
      estimated_minutes: ex.estimated_minutes,
      source: "ai_assistant",
    });
    setCaptureResult(null);
    setQuickInput("");
    loadDashboard();
  };

  const startVoiceCapture = () => {
    const SpeechRec =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      alert("Web Speech API is not supported in this browser. Type your command instead.");
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = user?.preferred_language === "hi" ? "hi-IN" : "en-US";
    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setQuickInput(transcript);
    };
    recognition.start();
  };

  const toggleTaskDone = async (task) => {
    const nextStatus = task.status === "completed" ? "pending" : "completed";
    await tasksApi.update(task.id, { status: nextStatus });
    loadDashboard();
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-28 rounded-2xl bg-obsidian-800" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-obsidian-800" />
          ))}
        </div>
      </div>
    );
  }

  const pendingTasks = tasks.filter((t) => t.status !== "completed").slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Hello, {user?.full_name?.split(" ")[0]}
          </h1>
          <p className="text-sm text-slate-400">
            Capture anything in seconds. LifeOS organizes the rest.
          </p>
        </div>
        <Link to="/app/planner" className="btn-primary self-start">
          <Sparkles className="h-4 w-4" /> Plan My Day
        </Link>
      </div>

      {/* Quick AI / Voice Capture */}
      <div className="glass-card p-5 space-y-3 border-indigo-500/30">
        <form onSubmit={handleQuickCapture} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder='Try: "Remind me to submit assignment tomorrow at 5 PM" or Hindi voice...'
            className="input-dark flex-1"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={startVoiceCapture}
              className={`btn-secondary ${
                listening ? "border-rose-500 text-rose-400" : ""
              }`}
              title="Voice Input"
            >
              <Mic className="h-4 w-4" />
              {listening ? "Listening..." : "Speak"}
            </button>
            <button type="submit" className="btn-primary">
              <Send className="h-4 w-4" /> Extract
            </button>
          </div>
        </form>

        {captureResult && (
          <div className="rounded-xl bg-obsidian-900/90 border border-slate-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {captureResult.clarification_needed ? (
              <p className="text-sm text-amber-300">
                {captureResult.clarification_question}
              </p>
            ) : (
              <div>
                <p className="text-xs uppercase tracking-wider text-indigo-400 font-semibold">
                  AI Extracted Task ({captureResult.language_detected.toUpperCase()})
                </p>
                <p className="font-semibold text-sm mt-0.5">
                  {captureResult.extracted_task?.title}
                </p>
                <p className="text-xs text-slate-400">
                  Priority: {captureResult.extracted_task?.priority} • Due:{" "}
                  {captureResult.extracted_task?.due_date || "Flexible"}{" "}
                  {captureResult.extracted_task?.due_time || ""}
                </p>
              </div>
            )}
            <div className="flex gap-2">
              {!captureResult.clarification_needed && (
                <button onClick={confirmQuickTask} className="btn-primary text-xs py-2">
                  Confirm & Save
                </button>
              )}
              <button
                onClick={() => setCaptureResult(null)}
                className="btn-secondary text-xs py-2"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold mt-2">{overview?.completed_tasks ?? 0}</p>
          <p className="text-xs text-emerald-400 mt-1">
            {overview?.completion_percentage ?? 0}% completion rate
          </p>
        </div>

        <div className="glass-card p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Pending Tasks</span>
            <Clock className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-bold mt-2">{overview?.pending_tasks ?? 0}</p>
          <p className="text-xs text-slate-400 mt-1">
            {overview?.in_progress_tasks ?? 0} in progress
          </p>
        </div>

        <div className="glass-card p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Overdue</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>
          <p className="text-2xl font-bold mt-2">{overview?.overdue_tasks ?? 0}</p>
          <p className="text-xs text-rose-400 mt-1">Needs rescheduling</p>
        </div>

        <div className="glass-card p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Active Streak</span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold mt-2">{overview?.streak_days ?? 0}d</p>
          <p className="text-xs text-slate-400 mt-1">
            {overview?.documents_scanned ?? 0} docs scanned
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">Priority Pending Tasks</h2>
            <Link
              to="/app/tasks"
              className="text-xs text-indigo-400 hover:underline inline-flex items-center gap-1"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {pendingTasks.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              All caught up! Use Quick Capture above or open AI Assistant to add tasks.
            </p>
          ) : (
            <div className="space-y-2.5">
              {pendingTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between rounded-xl bg-obsidian-900/70 border border-slate-800 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={task.status === "completed"}
                      onChange={() => toggleTaskDone(task)}
                      className="h-4 w-4 rounded accent-indigo-500 cursor-pointer"
                    />
                    <div>
                      <p className="text-sm font-medium">{task.title}</p>
                      <p className="text-xs text-slate-400">
                        {task.due_date || "No due date"} {task.due_time || ""} •{" "}
                        {task.category}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300 capitalize">
                    {task.priority}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="glass-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-sm flex items-center gap-2">
                <FileText className="h-4 w-4 text-cyan-400" /> Recent Scans
              </h2>
              <Link to="/app/documents" className="text-xs text-indigo-400 hover:underline">
                Scan
              </Link>
            </div>
            {docs.slice(0, 3).map((d) => (
              <div
                key={d.id}
                className="rounded-xl bg-obsidian-900/70 p-3 text-xs border border-slate-800"
              >
                <p className="font-medium truncate">{d.filename}</p>
                <p className="text-slate-400 mt-0.5">
                  {d.suggested_tasks?.length || 0} task suggestion(s) • {d.status}
                </p>
              </div>
            ))}
            {docs.length === 0 && (
              <p className="text-xs text-slate-500">No documents scanned yet.</p>
            )}
          </div>

          <div className="glass-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-sm flex items-center gap-2">
                <MapPin className="h-4 w-4 text-emerald-400" /> Active Reminders
              </h2>
              <Link to="/app/settings" className="text-xs text-indigo-400 hover:underline">
                Manage
              </Link>
            </div>
            {reminders.slice(0, 3).map((r) => (
              <div
                key={r.id}
                className="rounded-xl bg-obsidian-900/70 p-3 text-xs border border-slate-800"
              >
                <p className="font-medium">{r.title}</p>
                <p className="text-slate-400 mt-0.5">
                  {r.reminder_type === "location"
                    ? `Geofence: ${r.location_name || "Saved GPS"} (${r.radius_meters}m)`
                    : `Time reminder`}
                </p>
              </div>
            ))}
            {reminders.length === 0 && (
              <p className="text-xs text-slate-500">No active reminders configured.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
