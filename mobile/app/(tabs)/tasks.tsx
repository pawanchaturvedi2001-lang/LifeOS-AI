import { Plus, RefreshCw, Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { tasksApi } from "../../src/api/client";
import {
  cacheTasks,
  enqueueOfflineTask,
  getCachedTasks,
  getOfflineQueue,
  syncOfflineTasks,
} from "../../src/services/offlineSync";
import { COLORS } from "../../src/theme";

export default function TasksScreen() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<"medium" | "high" | "urgent">("medium");
  const [offlineCount, setOfflineCount] = useState(0);

  const loadTasks = async () => {
    const q = await getOfflineQueue();
    setOfflineCount(q.length);
    try {
      const data = await tasksApi.list();
      setTasks(data);
      await cacheTasks(data);
    } catch {
      setTasks(await getCachedTasks());
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const addTask = async () => {
    if (!title.trim()) return;
    try {
      await tasksApi.create({ title: title.trim(), priority });
      setTitle("");
      loadTasks();
    } catch {
      await enqueueOfflineTask({
        title: title.trim(),
        priority,
        category: "general",
      });
      setTitle("");
      setOfflineCount((c) => c + 1);
      Alert.alert("Saved Offline", "Task queued locally and will sync when online.");
    }
  };

  const toggleDone = async (task: any) => {
    const next = task.status === "completed" ? "pending" : "completed";
    await tasksApi.update(task.id, { status: next });
    loadTasks();
  };

  const deleteTask = async (id: string) => {
    await tasksApi.remove(id);
    loadTasks();
  };

  const handleSync = async () => {
    const res = await syncOfflineTasks();
    setTasks(res.tasks);
    setOfflineCount(0);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.createBox}>
        <TextInput
          placeholder="Quick capture a task..."
          placeholderTextColor={COLORS.textMuted}
          value={title}
          onChangeText={setTitle}
          style={styles.input}
        />
        <TouchableOpacity onPress={addTask} style={styles.addBtn}>
          <Plus color="#FFF" size={20} />
        </TouchableOpacity>
      </View>

      <View style={styles.priorityRow}>
        {(["medium", "high", "urgent"] as const).map((p) => (
          <TouchableOpacity
            key={p}
            onPress={() => setPriority(p)}
            style={[styles.pChip, priority === p && styles.pChipActive]}
          >
            <Text style={styles.pText}>{p.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
        {offlineCount > 0 && (
          <TouchableOpacity onPress={handleSync} style={styles.syncChip}>
            <RefreshCw color={COLORS.amber} size={13} />
            <Text style={styles.syncText}>Sync ({offlineCount})</Text>
          </TouchableOpacity>
        )}
      </View>

      {tasks.map((t) => (
        <View key={t.id} style={styles.card}>
          <TouchableOpacity onPress={() => toggleDone(t)} style={{ flex: 1 }}>
            <Text
              style={[
                styles.taskTitle,
                t.status === "completed" && styles.completedText,
              ]}
            >
              {t.status === "completed" ? "✓ " : "○ "}
              {t.title}
            </Text>
            <Text style={styles.meta}>
              {t.priority.toUpperCase()} • {t.due_date || "No deadline"}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => deleteTask(t.id)}>
            <Trash2 color={COLORS.rose} size={18} />
          </TouchableOpacity>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10, backgroundColor: COLORS.bg, flexGrow: 1 },
  createBox: { flexDirection: "row", gap: 8 },
  input: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
  },
  addBtn: {
    backgroundColor: COLORS.indigo,
    borderRadius: 12,
    padding: 12,
    justifyContent: "center",
  },
  priorityRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  pChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  pChipActive: { borderColor: COLORS.indigo, backgroundColor: COLORS.indigoSoft },
  pText: { color: COLORS.text, fontSize: 11, fontWeight: "600" },
  syncChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginLeft: "auto",
  },
  syncText: { color: COLORS.amber, fontSize: 12, fontWeight: "600" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  taskTitle: { color: COLORS.text, fontSize: 14, fontWeight: "600" },
  completedText: { textDecorationLine: "line-through", color: COLORS.textMuted },
  meta: { color: COLORS.textMuted, fontSize: 11, marginTop: 3 },
});
