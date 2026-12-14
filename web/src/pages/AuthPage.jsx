import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, KeyRound, Loader2, Sparkles } from "lucide-react";
import { authApi } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
  const [mode, setMode] = useState(initialMode); // login | register | forgot | reset
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [language, setLanguage] = useState("en");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setSubmitting(true);

    try {
      if (mode === "login") {
        await login(email, password);
        navigate("/app/dashboard");
      } else if (mode === "register") {
        await register({
          email,
          full_name: fullName,
          password,
          preferred_language: language,
        });
        navigate("/app/dashboard");
      } else if (mode === "forgot") {
        const res = await authApi.forgotPassword(email);
        setInfo(
          res.reset_token
            ? `Reset token generated: ${res.reset_token}`
            : res.message
        );
        if (res.reset_token) {
          setResetToken(res.reset_token);
          setMode("reset");
        }
      } else if (mode === "reset") {
        const res = await authApi.resetPassword({
          token: resetToken,
          new_password: newPassword,
        });
        setInfo(res.message);
        setMode("login");
      }
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to complete request. Please check inputs."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-obsidian-950 flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to LifeOS AI
        </Link>

        <div className="glass-card p-7 space-y-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center">
              {mode === "forgot" || mode === "reset" ? (
                <KeyRound className="h-5 w-5 text-white" />
              ) : (
                <Sparkles className="h-5 w-5 text-white" />
              )}
            </div>
            <div>
              <h1 className="text-xl font-bold">
                {mode === "login" && "Welcome back"}
                {mode === "register" && "Create your LifeOS account"}
                {mode === "forgot" && "Reset your password"}
                {mode === "reset" && "Set a new password"}
              </h1>
              <p className="text-xs text-slate-400">
                Shared authentication across Web & Android
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}
          {info && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300 break-all">
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="input-dark"
                />
              </div>
            )}

            {mode !== "reset" && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@lifeos.ai"
                  className="input-dark"
                />
              </div>
            )}

            {(mode === "login" || mode === "register") && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="input-dark"
                />
              </div>
            )}

            {mode === "register" && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Preferred Language
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="input-dark"
                >
                  <option value="en">English (EN)</option>
                  <option value="hi">Hindi / Hinglish (HI)</option>
                </select>
              </div>
            )}

            {mode === "reset" && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Reset Token
                  </label>
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="input-dark"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="input-dark"
                  />
                </div>
              </>
            )}

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "login" && "Sign In"}
              {mode === "register" && "Create Account"}
              {mode === "forgot" && "Generate Reset Token"}
              {mode === "reset" && "Update Password"}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800">
            {mode === "login" ? (
              <>
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="text-indigo-400 hover:underline"
                >
                  Create an account
                </button>
                <button
                  type="button"
                  onClick={() => setMode("forgot")}
                  className="hover:text-slate-200"
                >
                  Forgot password?
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setMode("login")}
                className="text-indigo-400 hover:underline"
              >
                Already have an account? Sign in
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
