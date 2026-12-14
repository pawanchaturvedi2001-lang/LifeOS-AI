import AsyncStorage from "@react-native-async-storage/async-storage";
import { tasksApi } from "../api/client";

const CACHE_KEY = "lifeos_cached_tasks";
const QUEUE_KEY = "lifeos_mobile_offline_queue";

export interface OfflineTaskItem {
  client_id: string;
  title: string;
  description?: string;
  status: "pending" | "in_progress" | "completed";
  priority: "low" | "medium" | "high" | "urgent";
  category: string;
  source: "sync";
  updated_at: string;
}

export async function cacheTasks(tasks: unknown[]): Promise<void> {
  await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(tasks));
}

export async function getCachedTasks(): Promise<any[]> {
  const raw = await AsyncStorage.getItem(CACHE_KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function getOfflineQueue(): Promise<OfflineTaskItem[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function enqueueOfflineTask(
  payload: Pick<OfflineTaskItem, "title" | "priority" | "category"> & {
    description?: string;
  }
): Promise<OfflineTaskItem> {
  const queue = await getOfflineQueue();
  const item: OfflineTaskItem = {
    client_id: `android-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: payload.title,
    description: payload.description,
    status: "pending",
    priority: payload.priority || "medium",
    category: payload.category || "general",
    source: "sync",
    updated_at: new Date().toISOString(),
  };
  queue.push(item);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  return item;
}

export async function syncOfflineTasks(): Promise<{
  synced: number;
  tasks: any[];
}> {
  const queue = await getOfflineQueue();
  if (!queue.length) {
    const fresh = await tasksApi.list();
    await cacheTasks(fresh);
    return { synced: 0, tasks: fresh };
  }
  const result = await tasksApi.sync(queue);
  const applied = new Set<string>(result.applied_client_ids || []);
  const remaining = queue.filter((q) => !applied.has(q.client_id));
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  await cacheTasks(result.tasks || []);
  return { synced: applied.size, tasks: result.tasks || [] };
}
