import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { notificationsApi } from "../src/api/client";
import { sendLocalNotification } from "../src/services/notificationService";
import { COLORS } from "../src/theme";

export default function NotificationsScreen() {
  const [items, setItems] = useState<any[]>([]);

  const load = async () => {
    try {
      const data = await notificationsApi.list();
      setItems(data);
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    await notificationsApi.markRead(id);
    load();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <TouchableOpacity
        onPress={() =>
          sendLocalNotification(
            "LifeOS AI Reminder",
            "Local push alerts are active on your device."
          )
        }
        style={styles.testBtn}
      >
        <Text style={styles.testBtnText}>Send Test Push Notification</Text>
      </TouchableOpacity>

      {items.length === 0 ? (
        <Text style={styles.empty}>No notifications yet.</Text>
      ) : (
        items.map((n) => (
          <TouchableOpacity
            key={n.id}
            onPress={() => !n.is_read && markRead(n.id)}
            style={[styles.card, !n.is_read && styles.unreadCard]}
          >
            <Text style={styles.title}>{n.title}</Text>
            <Text style={styles.body}>{n.body}</Text>
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10, backgroundColor: COLORS.bg, flexGrow: 1 },
  testBtn: {
    backgroundColor: COLORS.indigo,
    padding: 13,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 6,
  },
  testBtnText: { color: "#FFF", fontWeight: "700", fontSize: 13 },
  empty: { color: COLORS.textMuted, textAlign: "center", marginTop: 40 },
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  unreadCard: { borderColor: COLORS.indigo, backgroundColor: COLORS.indigoSoft },
  title: { color: COLORS.text, fontWeight: "700", fontSize: 14 },
  body: { color: COLORS.textMuted, fontSize: 12 },
});
