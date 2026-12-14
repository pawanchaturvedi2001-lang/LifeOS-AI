import React, { useEffect, useState } from "react";
import { Compass, MapPin, Plus, Save, Settings, Trash2 } from "lucide-react";
import { remindersApi } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [language, setLanguage] = useState(user?.preferred_language || "en");
  const [timezone, setTimezone] = useState(user?.timezone_name || "Asia/Kolkata");
  const [prefs, setPrefs] = useState(
    user?.notification_preferences || {
      push_enabled: true,
      location_reminders_enabled: true,
      daily_digest_enabled: true,
    }
  );
  const [savedMsg, setSavedMsg] = useState("");

  const [reminders, setReminders] = useState([]);
  const [remTitle, setRemTitle] = useState("");
  const [locName, setLocName] = useState("");
  const [lat, setLat] = useState("28.6139");
  const [lon, setLon] = useState("77.2090");
  const [radius, setRadius] = useState("250");
  const [geoStatus, setGeoStatus] = useState("");

  const loadReminders = async () => {
    const data = await remindersApi.list();
    setReminders(data);
  };

  useEffect(() => {
    loadReminders();
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    await updateProfile({
      full_name: fullName,
      preferred_language: language,
      timezone_name: timezone,
      notification_preferences: prefs,
    });
    setSavedMsg("Profile and notification preferences saved.");
  };

  const captureCurrentCoords = () => {
    if (!navigator.geolocation) {
      setGeoStatus("Browser geolocation is unavailable.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLon(pos.coords.longitude.toFixed(6));
        setGeoStatus("Captured current GPS coordinates.");
      },
      () => setGeoStatus("Location permission denied or unavailable.")
    );
  };

  const createLocationReminder = async (e) => {
    e.preventDefault();
    await remindersApi.create({
      title: remTitle,
      reminder_type: "location",
      location_name: locName || "Configured Geofence",
      latitude: Number(lat),
      longitude: Number(lon),
      radius_meters: Number(radius) || 250,
      trigger_on: "enter",
    });
    setRemTitle("");
    setLocName("");
    loadReminders();
  };

  const testGeofence = async () => {
    const res = await remindersApi.checkLocation(Number(lat), Number(lon));
    setGeoStatus(
      `Evaluated ${res.evaluated_count} geofence(s): ${res.triggered.length} triggered.`
    );
    loadReminders();
  };

  const deleteReminder = async (id) => {
    await remindersApi.remove(id);
    loadReminders();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings className="h-6 w-6 text-indigo-400" /> Profile, Settings & Location
          Reminders
        </h1>
        <p className="text-sm text-slate-400">
          Manage your cross-platform account, language, privacy, and geofence reminders
        </p>
      </div>

      {/* Profile Settings */}
      <form onSubmit={saveProfile} className="glass-card p-6 space-y-4">
        <h2 className="font-semibold text-base">Account & Preferences</h2>
        {savedMsg && (
          <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
            {savedMsg}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Full Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input-dark"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="input-dark"
            >
              <option value="en">English (EN)</option>
              <option value="hi">Hindi / Hinglish (HI)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Timezone</label>
            <input
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="input-dark"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2 text-xs">
          {[
            ["push_enabled", "Push Notifications"],
            ["location_reminders_enabled", "Geofence Location Reminders"],
            ["daily_digest_enabled", "Morning AI Daily Digest"],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(prefs[key])}
                onChange={(e) => setPrefs({ ...prefs, [key]: e.target.checked })}
                className="h-4 w-4 accent-indigo-500"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        <button type="submit" className="btn-primary">
          <Save className="h-4 w-4" /> Save Preferences
        </button>
      </form>

      {/* Location-Aware Reminders */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-base flex items-center gap-2">
              <MapPin className="h-4 w-4 text-emerald-400" /> Location-Aware Reminders
            </h2>
            <p className="text-xs text-slate-400">
              Battery-friendly geofences synced to your Android mobile device
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={captureCurrentCoords} className="btn-secondary text-xs">
              <Compass className="h-3.5 w-3.5" /> Use GPS
            </button>
            <button type="button" onClick={testGeofence} className="btn-secondary text-xs">
              Test Geofence Check
            </button>
          </div>
        </div>

        {geoStatus && (
          <p className="text-xs text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 rounded-lg px-3 py-2">
            {geoStatus}
          </p>
        )}

        <form onSubmit={createLocationReminder} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input
            required
            placeholder="Reminder title"
            value={remTitle}
            onChange={(e) => setRemTitle(e.target.value)}
            className="input-dark sm:col-span-2"
          />
          <input
            placeholder="Location name"
            value={locName}
            onChange={(e) => setLocName(e.target.value)}
            className="input-dark"
          />
          <input
            placeholder="Lat"
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            className="input-dark"
          />
          <div className="flex gap-2">
            <input
              placeholder="Lon"
              value={lon}
              onChange={(e) => setLon(e.target.value)}
              className="input-dark"
            />
            <button type="submit" className="btn-primary px-3" title="Add Geofence">
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </form>

        <div className="space-y-2">
          {reminders.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between rounded-xl bg-obsidian-900/70 border border-slate-800 px-4 py-3 text-xs"
            >
              <div>
                <p className="font-semibold text-slate-100">{r.title}</p>
                <p className="text-slate-400">
                  {r.reminder_type === "location"
                    ? `${r.location_name} (${r.latitude}, ${r.longitude}) • ${r.radius_meters}m`
                    : "Time reminder"}{" "}
                  • {r.is_triggered ? "Triggered" : "Armed"}
                </p>
              </div>
              <button
                onClick={() => deleteReminder(r.id)}
                className="text-slate-400 hover:text-rose-400 p-1.5"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
