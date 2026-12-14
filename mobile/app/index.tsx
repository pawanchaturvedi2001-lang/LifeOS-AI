import { useRouter } from "expo-router";
import { Sparkles } from "lucide-react-native";
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../src/context/AuthContext";
import { COLORS } from "../src/theme";

export default function SplashScreen() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(() => {
      if (user) {
        router.replace("/(tabs)");
      } else {
        router.replace("/auth");
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [loading, user, router]);

  return (
    <View style={styles.container}>
      <View style={styles.logoBox}>
        <Sparkles color="#FFFFFF" size={38} />
      </View>
      <Text style={styles.title}>LifeOS AI</Text>
      <Text style={styles.tagline}>
        Capture Anything. Understand Everything. Never Miss Anything.
      </Text>
      <ActivityIndicator color={COLORS.indigo} style={{ marginTop: 28 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  logoBox: {
    width: 76,
    height: 76,
    borderRadius: 22,
    backgroundColor: COLORS.indigo,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
    color: COLORS.text,
  },
  tagline: {
    marginTop: 8,
    textAlign: "center",
    color: COLORS.textMuted,
    fontSize: 13,
  },
});
