import { useRouter } from "expo-router";
import { Bell, CalendarClock, RefreshCw } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { analyticsApi, tasksApi } from "../../src/api/client";
import { useAuth } from "../../src/context/AuthContext";
import {
  getCachedTasks,
  getOfflineQueue,
  syncOfflineTasks,
} from "../../src/services/offlineSync";
import { COLORS } from "../../src/theme";

export default function HomeDashboardScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [overview, setOverview] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [offlineCount, setOfflineCount] = useState(0);

  const loadData = async () => {
    const queue = await getOfflineQueue();
    setOfflineCount(queue.length);
    try {
      const [ov, tk] = await Promise.all([
        analyticsApi.overview(),
        tasksApi.list(),
      ]);
      setOverview(ov);
      setTasks(tk.filter((t: any) => t.status !== "completed").slice(0, 5));
    } catch {
      const cached = await getCachedTasks();
      setTasks(cached.slice(0, 5));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSync = async () => {
    const res = await syncOfflineTasks();
    setTasks(res.tasks.filter((t: any) => t.status !== "completed").slice(0, 5));
    setOfflineCount(0);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.greeting}>
            Hello, {user?.full_name?.split(" ")[0] || "Creator"}
          </Text>
          <Text style={styles.sub}>Synced with LifeOS Cloud</Text>
        </View>
        <View style={styles.iconRow}>
          <TouchableOpacity
            onPress={() => router.push("/planner")}
            style={styles.iconBtn}
          >
            <CalendarClock color={COLORS.indigo} size={20} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push("/notifications")}
            style={styles.iconBtn}
          >
            <Bell color={COLORS.cyan} size={20} />
          </TouchableOpacity>
        </View>
      </View>

      {offlineCount > 0 && (
        <TouchableOpacity onPress={handleSync} style={styles.syncBanner}>
          <RefreshCw color={COLORS.amber} size={16} />
          <Text style={styles.syncText}>
            {offlineCount} offline item(s) waiting — Tap to Sync Now
          </Text>
        </TouchableOpacity>
      )}

      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Completed</Text>
          <Text style={styles.kpiValue}>{overview?.completed_tasks ?? 0}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Pending</Text>
          <Text style={styles.kpiValue}>{overview?.pending_tasks ?? 0}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Overdue</Text>
          <Text style={[styles.kpiValue, { color: COLORS.rose }]}>
            {overview?.overdue_tasks ?? 0}
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Completion</Text>
          <Text style={[styles.kpiValue, { color: COLORS.emerald }]}>
            {overview?.completion_percentage ?? 0}%
          </Text>
        </View>
      </View>

      <View style={styles.quickRow}>
        <TouchableOpacity
          onPress={() => router.push("/(tabs)/assistant")}
          style={styles.quickBtn}
        >
          <Text style={styles.quickBtnText}>Voice AI</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.push("/(tabs)/scanner")}
          style={styles.quickBtn}
        >
          <Text style={styles.quickBtnText}>Scan Doc</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.push("/planner")}
          style={styles.quickBtn}
        >
          <Text style={styles.quickBtnText}>Plan Day</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Pending Focus Tasks</Text>
      {tasks.length === 0 ? (
        <Text style={styles.emptyText}>No pending tasks. Tap Voice AI to add one!</Text>
      ) : (
        tasks.map((t) => (
          <View key={t.id} style={styles.taskCard}>
            <Text style={styles.taskTitle}>{t.title}</Text>
            <Text style={styles.taskMeta}>
              {t.priority.toUpperCase()} • {t.due_date || "Flexible"}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, backgroundColor: COLORS.bg, flexGrow: 1 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  greeting: { color: COLORS.text, fontSize: 22, fontWeight: "800" },
  sub: { color: COLORS.textMuted, fontSize: 12 },
  iconRow: { flexDirection: "row", gap: 8 },
  iconBtn: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    borderRadius: 12,
  },
  syncBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(245, 158, 11, 0.14)",
    borderColor: COLORS.amber,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  syncText: { color: COLORS.amber, fontSize: 12, fontWeight: "600" },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpiCard: {
    width: "48%",
    backgroundColor: COLORS.card,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  kpiLabel: { color: COLORS.textMuted, fontSize: 12 },
  kpiValue: { color: COLORS.text, fontSize: 22, fontWeight: "800", marginTop: 4 },
  quickRow: { flexDirection: "row", gap: 8 },
  quickBtn: {
    flex: 1,
    backgroundColor: COLORS.indigo,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  quickBtnText: { color: "#FFF", fontWeight: "700", fontSize: 13 },
  sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: "700", marginTop: 4 },
  emptyText: { color: COLORS.textMuted, fontSize: 13 },
  taskCard: {
    backgroundColor: COLORS.card,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  taskTitle: { color: COLORS.text, fontSize: 14, fontWeight: "600" },
  taskMeta: { color: COLORS.textMuted, fontSize: 11 },
});
