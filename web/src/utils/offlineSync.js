import { tasksApi } from "../api/client";

const QUEUE_KEY = "lifeos_offline_task_queue";

export function getOfflineQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineTask(taskPayload) {
  const queue = getOfflineQueue();
  const item = {
    client_id: `web-offline-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: taskPayload.title,
    description: taskPayload.description || null,
    status: taskPayload.status || "pending",
    priority: taskPayload.priority || "medium",
    category: taskPayload.category || "general",
    due_date: taskPayload.due_date || null,
    due_time: taskPayload.due_time || null,
    estimated_minutes: taskPayload.estimated_minutes || 30,
    source: "sync",
    updated_at: new Date().toISOString(),
  };
  queue.push(item);
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  return item;
}

export async function syncOfflineTasks() {
  const queue = getOfflineQueue();
  if (!queue.length) return { synced: 0, tasks: [] };
  const result = await tasksApi.sync(queue);
  const applied = new Set(result.applied_client_ids || []);
  const remaining = queue.filter((q) => !applied.has(q.client_id));
  localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  return { synced: applied.size, tasks: result.tasks || [] };
}
