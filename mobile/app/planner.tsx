import { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { aiApi } from "../src/api/client";
import { COLORS } from "../src/theme";

export default function PlannerScreen() {
  const [plan, setPlan] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const loadPlan = async () => {
    setLoading(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const res = await aiApi.planDay({ target_date: today, include_weekly: true });
      setPlan(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlan();
  }, []);

  const applyPlan = async () => {
    if (!plan?.suggested_schedule?.length) return;
    const blocks = plan.suggested_schedule.map((b: any) => ({
      task_id: b.task_id,
      scheduled_start: b.suggested_start,
      scheduled_end: b.suggested_end,
    }));
    const updated = await aiApi.applyPlan(blocks);
    Alert.alert("Schedule Applied", `Saved focus schedule for ${updated.length} task(s).`);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerCard}>
        <Text style={styles.title}>Smart Daily Schedule</Text>
        <Text style={styles.summary}>{plan?.summary || "Generating AI focus blocks..."}</Text>
        <View style={styles.actions}>
          <TouchableOpacity onPress={loadPlan} style={styles.secondaryBtn}>
            <Text style={styles.btnText}>{loading ? "Planning..." : "Regenerate"}</Text>
          </TouchableOpacity>
          {plan?.suggested_schedule?.length > 0 && (
            <TouchableOpacity onPress={applyPlan} style={styles.primaryBtn}>
              <Text style={styles.btnText}>Approve & Apply</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {plan?.overdue_tasks?.length > 0 && (
        <View style={styles.overdueCard}>
          <Text style={styles.overdueTitle}>
            {plan.overdue_tasks.length} Overdue Task(s)
          </Text>
          {plan.overdue_tasks.map((t: any) => (
            <Text key={t.id} style={styles.overdueItem}>
              • {t.title} (Due {t.due_date})
            </Text>
          ))}
        </View>
      )}

      {(plan?.suggested_schedule || []).map((block: any) => (
        <View key={block.task_id} style={styles.blockCard}>
          <Text style={styles.timeText}>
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
          </Text>
          <Text style={styles.blockTitle}>{block.title}</Text>
          <Text style={styles.blockReason}>{block.reason}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: COLORS.bg, flexGrow: 1 },
  headerCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  title: { color: COLORS.text, fontSize: 18, fontWeight: "700" },
  summary: { color: COLORS.textMuted, fontSize: 13 },
  actions: { flexDirection: "row", gap: 10, marginTop: 4 },
  primaryBtn: {
    backgroundColor: COLORS.indigo,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  secondaryBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  btnText: { color: COLORS.text, fontWeight: "600", fontSize: 13 },
  overdueCard: {
    backgroundColor: "rgba(244, 63, 94, 0.12)",
    borderColor: COLORS.rose,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  overdueTitle: { color: COLORS.rose, fontWeight: "700", fontSize: 14 },
  overdueItem: { color: COLORS.text, fontSize: 12 },
  blockCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 4,
  },
  timeText: { color: COLORS.cyan, fontSize: 12, fontWeight: "600" },
  blockTitle: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
  blockReason: { color: COLORS.textMuted, fontSize: 12 },
});
