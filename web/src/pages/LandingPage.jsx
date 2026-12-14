import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bot,
  CalendarClock,
  CheckCircle2,
  FileScan,
  MapPin,
  Mic,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { healthApi } from "../api/client";
import { useAuth } from "../context/AuthContext";

const FEATURES = [
  {
    icon: Bot,
    title: "AI Personal Assistant",
    desc: "Understands natural commands, extracts dates, times, priorities, and asks before committing changes.",
  },
  {
    icon: Mic,
    title: "Voice-to-Action (EN + HI)",
    desc: "Speak naturally in English or Hindi to capture assignments, meetings, and reminders on the move.",
  },
  {
    icon: FileScan,
    title: "Smart Document OCR",
    desc: "Scan notes, PDFs, or syllabus sheets to extract deadlines and review structured task suggestions.",
  },
  {
    icon: CalendarClock,
    title: "AI Daily Planner",
    desc: "Organizes daily and weekly priorities, flags overdue items, and adapts schedules with your approval.",
  },
  {
    icon: MapPin,
    title: "Location-Aware Reminders",
    desc: "Battery-conscious geofencing triggers reminders right when you reach your campus, office, or store.",
  },
  {
    icon: BarChart3,
    title: "Productivity Analytics",
    desc: "Track completion rate, daily streaks, overdue alerts, and weekly execution momentum.",
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);

  useEffect(() => {
    healthApi
      .check()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100">
      <header className="max-w-7xl mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <span className="font-bold text-lg tracking-tight">LifeOS AI</span>
        </div>

        <div className="flex items-center gap-3">
          {health && (
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              API Online ({health.ai_provider})
            </span>
          )}
          <Link to={user ? "/app/dashboard" : "/auth"} className="btn-primary">
            {user ? "Open Dashboard" : "Get Started"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 pt-12 pb-24">
        <div className="text-center max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-xs font-medium text-indigo-300">
            <Smartphone className="h-3.5 w-3.5" />
            Unified Web + Android AI Productivity Ecosystem
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-tight">
            Capture Anything.{" "}
            <span className="bg-gradient-to-r from-indigo-400 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
              Understand Everything.
            </span>{" "}
            Never Miss Anything.
          </h1>

          <p className="text-base sm:text-lg text-slate-400 leading-relaxed">
            Turn voice notes, scanned documents, and everyday intentions into structured
            tasks, practical daily schedules, and location-aware reminders—synchronized
            in real time across your laptop and smartphone.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              to={user ? "/app/dashboard" : "/auth?mode=register"}
              className="btn-primary px-6 py-3 text-base"
            >
              Start Free Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/auth" className="btn-secondary px-6 py-3 text-base">
              Sign In
            </Link>
          </div>
        </div>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-20">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="glass-card p-6 hover:border-indigo-500/40 transition group"
            >
              <div className="h-11 w-11 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-4 group-hover:scale-105 transition">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-lg text-slate-100">{title}</h3>
              <p className="text-sm text-slate-400 mt-2 leading-relaxed">{desc}</p>
            </div>
          ))}
        </section>

        <section className="glass-card p-8 mt-16 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold">Built for Real Cross-Device Workflows</h2>
            <p className="text-sm text-slate-400 max-w-xl">
              One PostgreSQL-backed FastAPI core powers both the React web dashboard and
              the Expo React Native Android companion—complete with offline task capture
              and conflict-safe synchronization.
            </p>
          </div>
          <div className="flex flex-col gap-2 text-sm text-slate-300">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Explicit confirmation before AI mutations
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> English & Hindi voice task capture
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Privacy-first geofence reminders
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}
