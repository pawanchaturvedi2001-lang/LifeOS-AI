import { useRouter } from "expo-router";
import { MapPin } from "lucide-react-native";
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
import { remindersApi } from "../../src/api/client";
import { useAuth } from "../../src/context/AuthContext";
import { evaluateLocationReminders } from "../../src/services/locationService";
import { registerPushNotifications } from "../../src/services/notificationService";
import { COLORS } from "../../src/theme";

export default function SettingsScreen() {
  const { user, updateProfile, logout } = useAuth();
  const router = useRouter();
  const [remTitle, setRemTitle] = useState("");
  const [locationName, setLocationName] = useState("");
  const [reminders, setReminders] = useState<any[]>([]);

  const loadReminders = async () => {
    try {
      setReminders(await remindersApi.list());
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    loadReminders();
  }, []);

  const toggleLanguage = async () => {
    const next = user?.preferred_language === "hi" ? "en" : "hi";
    await updateProfile({ preferred_language: next });
    Alert.alert("Language Updated", `Switched preferred language to ${next.toUpperCase()}.`);
  };

  const createHereReminder = async () => {
    if (!remTitle.trim()) return;
    try {
      const { coords } = await evaluateLocationReminders();
      await remindersApi.create({
        title: remTitle.trim(),
        reminder_type: "location",
        location_name: locationName.trim() || "Saved GPS Spot",
        latitude: coords.latitude,
        longitude: coords.longitude,
        radius_meters: 200,
        trigger_on: "enter",
      });
      setRemTitle("");
      setLocationName("");
      loadReminders();
      Alert.alert("Geofence Created", "Location reminder armed at your current GPS spot.");
    } catch (err: any) {
      Alert.alert("Location Error", err?.message || "Enable GPS permission to save geofence.");
    }
  };

  const checkNearbyNow = async () => {
    try {
      const { result } = await evaluateLocationReminders();
      Alert.alert(
        "Geofence Check",
        `Evaluated ${result.evaluated_count} reminder(s), triggered ${result.triggered.length}.`
      );
      loadReminders();
    } catch (err: any) {
      Alert.alert("Location Error", err?.message || "Permission required.");
    }
  };

  const enablePush = async () => {
    const token = await registerPushNotifications();
    Alert.alert(
      "Notifications",
      token
        ? "Push notifications enabled and synced."
        : "Local notifications enabled (Expo Go remote token unavailable in simulator)."
    );
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/auth");
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>{user?.full_name}</Text>
        <Text style={styles.sub}>{user?.email}</Text>
        <View style={styles.row}>
          <TouchableOpacity onPress={toggleLanguage} style={styles.secondaryBtn}>
            <Text style={styles.btnText}>
              Lang: {user?.preferred_language?.toUpperCase() || "EN"}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={enablePush} style={styles.secondaryBtn}>
            <Text style={styles.btnText}>Enable Push</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.locHeader}>
          <MapPin color={COLORS.emerald} size={18} />
          <Text style={styles.sectionTitle}>Location-Aware Reminders</Text>
        </View>
        <TextInput
          placeholder="Reminder (e.g. Pick up lab notebook)"
          placeholderTextColor={COLORS.textMuted}
          value={remTitle}
          onChangeText={setRemTitle}
          style={styles.input}
        />
        <TextInput
          placeholder="Place name (e.g. Campus Library)"
          placeholderTextColor={COLORS.textMuted}
          value={locationName}
          onChangeText={setLocationName}
          style={styles.input}
        />
        <View style={styles.row}>
          <TouchableOpacity onPress={createHereReminder} style={styles.primaryBtn}>
            <Text style={styles.btnText}>Save at Current GPS</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={checkNearbyNow} style={styles.secondaryBtn}>
            <Text style={styles.btnText}>Check Nearby</Text>
          </TouchableOpacity>
        </View>

        {reminders.map((r) => (
          <View key={r.id} style={styles.remRow}>
            <Text style={styles.remTitle}>{r.title}</Text>
            <Text style={styles.sub}>
              {r.location_name || "Time"} • {r.is_triggered ? "Triggered" : "Armed"}
            </Text>
          </View>
        ))}
      </View>

      <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, backgroundColor: COLORS.bg, flexGrow: 1 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  title: { color: COLORS.text, fontSize: 18, fontWeight: "700" },
  sub: { color: COLORS.textMuted, fontSize: 12 },
  locHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  sectionTitle: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    color: COLORS.text,
    fontSize: 13,
  },
  row: { flexDirection: "row", gap: 8 },
  primaryBtn: {
    flex: 1,
    backgroundColor: COLORS.indigo,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  btnText: { color: COLORS.text, fontSize: 12, fontWeight: "700" },
  remRow: {
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingTop: 8,
  },
  remTitle: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  logoutBtn: {
    borderColor: COLORS.rose,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
  },
  logoutText: { color: COLORS.rose, fontWeight: "700", fontSize: 14 },
});
