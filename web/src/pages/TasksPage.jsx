import React, { useEffect, useState } from "react";
import { Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { tasksApi } from "../api/client";
import {
  enqueueOfflineTask,
  getOfflineQueue,
  syncOfflineTasks,
} from "../utils/offlineSync";

const EMPTY_FORM = {
  title: "",
  description: "",
  status: "pending",
  priority: "medium",
  category: "general",
  due_date: "",
  due_time: "",
  estimated_minutes: 30,
};

export default function TasksPage() {
  const [tasks, setTasks] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errorMsg, setErrorMsg] = useState("");
  const [offlineQueue, setOfflineQueue] = useState(getOfflineQueue());

  const loadTasks = async () => {
    try {
      const data = await tasksApi.list({
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        search: search || undefined,
      });
      setTasks(data);
      setErrorMsg("");
    } catch {
      setErrorMsg("Unable to fetch latest tasks from server. Showing available state.");
    }
  };

  useEffect(() => {
    loadTasks();
  }, [statusFilter, priorityFilter, search]);

  const openCreateModal = () => {
    setEditingTaskId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEditModal = (task) => {
    setEditingTaskId(task.id);
    setForm({
      title: task.title || "",
      description: task.description || "",
      status: task.status || "pending",
      priority: task.priority || "medium",
      category: task.category || "general",
      due_date: task.due_date || "",
      due_time: task.due_time || "",
      estimated_minutes: task.estimated_minutes || 30,
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    const payload = {
      ...form,
      due_date: form.due_date || null,
      due_time: form.due_time || null,
      estimated_minutes: Number(form.estimated_minutes) || 30,
    };

    try {
      if (editingTaskId) {
        await tasksApi.update(editingTaskId, payload);
      } else {
        await tasksApi.create(payload);
      }
      await loadTasks();
    } catch {
      if (editingTaskId) {
        setErrorMsg("Failed to update task. Please check your connection and try again.");
      } else {
        enqueueOfflineTask(payload);
        setOfflineQueue(getOfflineQueue());
      }
    }
    setShowModal(false);
    setEditingTaskId(null);
    setForm(EMPTY_FORM);
  };

  const toggleStatus = async (task) => {
    const next = task.status === "completed" ? "pending" : "completed";
    try {
      await tasksApi.update(task.id, { status: next });
      await loadTasks();
    } catch {
      setErrorMsg("Could not update task status.");
    }
  };

  const removeTask = async (id) => {
    try {
      await tasksApi.remove(id);
      await loadTasks();
    } catch {
      setErrorMsg("Could not delete task.");
    }
  };

  const syncNow = async () => {
    try {
      await syncOfflineTasks();
      setOfflineQueue(getOfflineQueue());
      await loadTasks();
    } catch {
      setErrorMsg("Sync failed. Please verify backend connectivity.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">My Tasks</h1>
          <p className="text-sm text-slate-400">
            Synchronized across web & mobile with offline capture support
          </p>
        </div>
        <div className="flex gap-2">
          {offlineQueue.length > 0 && (
            <button onClick={syncNow} className="btn-secondary">
              <RefreshCw className="h-4 w-4" /> Sync Offline ({offlineQueue.length})
            </button>
          )}
          <button onClick={openCreateModal} className="btn-primary">
            <Plus className="h-4 w-4" /> New Task
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Filters */}
      <div className="glass-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            className="input-dark pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-dark"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="input-dark"
        >
          <option value="">All Priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {/* Offline Queue Preview */}
      {offlineQueue.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 space-y-1">
          <p className="font-semibold">
            {offlineQueue.length} offline task(s) queued for synchronization:
          </p>
          {offlineQueue.map((q) => (
            <p key={q.client_id}>• {q.title}</p>
          ))}
        </div>
      )}

      {/* Task List */}
      <div className="space-y-2.5">
        {tasks.length === 0 ? (
          <div className="glass-card p-10 text-center text-sm text-slate-400">
            No tasks match your filters. Create one above or ask the AI Assistant!
          </div>
        ) : (
          tasks.map((task) => (
            <div
              key={task.id}
              className="glass-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={task.status === "completed"}
                  onChange={() => toggleStatus(task)}
                  className="mt-1 h-4 w-4 accent-indigo-500 cursor-pointer"
                />
                <div>
                  <p
                    className={`font-medium text-sm ${
                      task.status === "completed" ? "line-through text-slate-500" : ""
                    }`}
                  >
                    {task.title}
                  </p>
                  {task.description && (
                    <p className="text-xs text-slate-400 mt-0.5">{task.description}</p>
                  )}
                  <div className="flex flex-wrap gap-2 mt-2 text-[11px] text-slate-400">
                    <span className="rounded bg-obsidian-900 px-2 py-0.5 capitalize">
                      {task.status.replace("_", " ")}
                    </span>
                    <span className="rounded bg-obsidian-900 px-2 py-0.5 capitalize">
                      {task.priority}
                    </span>
                    <span className="rounded bg-obsidian-900 px-2 py-0.5">
                      {task.due_date || "No deadline"} {task.due_time || ""}
                    </span>
                    <span className="rounded bg-obsidian-900 px-2 py-0.5 capitalize">
                      {task.source.replace("_", " ")}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 self-end sm:self-center">
                <button
                  onClick={() => openEditModal(task)}
                  className="text-slate-400 hover:text-indigo-400 p-2"
                  aria-label={`Edit ${task.title}`}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => removeTask(task.id)}
                  className="text-slate-400 hover:text-rose-400 p-2"
                  aria-label={`Delete ${task.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create / Edit Task Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="glass-card w-full max-w-md p-6 space-y-4"
          >
            <h2 className="text-lg font-bold">
              {editingTaskId ? "Edit Task" : "Create Task"}
            </h2>
            <input
              required
              placeholder="Task title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="input-dark"
            />
            <textarea
              placeholder="Description (optional)"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-dark"
              rows={2}
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="input-dark"
              >
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="input-dark"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
              <input
                type="text"
                placeholder="Category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="input-dark"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="date"
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                className="input-dark"
              />
              <input
                type="time"
                value={form.due_time}
                onChange={(e) => setForm({ ...form, due_time: e.target.value })}
                className="input-dark"
              />
              <input
                type="number"
                min={5}
                max={480}
                value={form.estimated_minutes}
                onChange={(e) =>
                  setForm({ ...form, estimated_minutes: e.target.value })
                }
                placeholder="Mins"
                className="input-dark"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setEditingTaskId(null);
                }}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                {editingTaskId ? "Update Task" : "Save Task"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
