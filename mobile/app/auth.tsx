import { useRouter } from "expo-router";
import { Sparkles } from "lucide-react-native";
import { useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { authApi } from "../src/api/client";
import { useAuth } from "../src/context/AuthContext";
import { COLORS } from "../src/theme";

export default function AuthScreen() {
  const { login, register } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email.trim(), password);
        router.replace("/(tabs)");
      } else if (mode === "register") {
        await register({
          email: email.trim(),
          full_name: fullName.trim(),
          password,
          preferred_language: language,
        });
        router.replace("/(tabs)");
      } else {
        const res = await authApi.forgotPassword(email.trim());
        Alert.alert(
          "Password Reset",
          res.reset_token
            ? `Reset token generated: ${res.reset_token}`
            : res.message
        );
        setMode("login");
      }
    } catch (err: any) {
      Alert.alert(
        "Authentication Error",
        err?.response?.data?.detail || "Check your credentials and backend connection."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <View style={styles.badge}>
          <Sparkles color="#FFFFFF" size={24} />
        </View>
        <Text style={styles.title}>
          {mode === "login"
            ? "Sign in to LifeOS AI"
            : mode === "register"
            ? "Create LifeOS Account"
            : "Recover Password"}
        </Text>
        <Text style={styles.subtitle}>
          Unified account synchronized with your Web workspace
        </Text>
      </View>

      <View style={styles.card}>
        {mode === "register" && (
          <TextInput
            placeholder="Full Name"
            placeholderTextColor={COLORS.textMuted}
            value={fullName}
            onChangeText={setFullName}
            style={styles.input}
          />
        )}

        <TextInput
          placeholder="Email Address"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          style={styles.input}
        />

        {mode !== "forgot" && (
          <TextInput
            placeholder="Password (min 6 chars)"
            placeholderTextColor={COLORS.textMuted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            style={styles.input}
          />
        )}

        {mode === "register" && (
          <View style={styles.langRow}>
            {(["en", "hi"] as const).map((lang) => (
              <TouchableOpacity
                key={lang}
                onPress={() => setLanguage(lang)}
                style={[
                  styles.langBtn,
                  language === lang && styles.langBtnActive,
                ]}
              >
                <Text style={styles.langText}>
                  {lang === "en" ? "English" : "Hindi / Hinglish"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={submitting}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>
            {submitting
              ? "Please wait..."
              : mode === "login"
              ? "Sign In"
              : mode === "register"
              ? "Create Account"
              : "Request Reset Token"}
          </Text>
        </TouchableOpacity>

        <View style={styles.links}>
          <TouchableOpacity
            onPress={() => setMode(mode === "login" ? "register" : "login")}
          >
            <Text style={styles.linkText}>
              {mode === "login" ? "Create account" : "Back to Sign In"}
            </Text>
          </TouchableOpacity>
          {mode === "login" && (
            <TouchableOpacity onPress={() => setMode("forgot")}>
              <Text style={styles.linkMuted}>Forgot password?</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: COLORS.bg,
    justifyContent: "center",
    padding: 20,
  },
  header: { alignItems: "center", marginBottom: 24 },
  badge: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: COLORS.indigo,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  title: { fontSize: 22, fontWeight: "700", color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textMuted, marginTop: 4, textAlign: "center" },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 12,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    color: COLORS.text,
    fontSize: 14,
  },
  langRow: { flexDirection: "row", gap: 10 },
  langBtn: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },
  langBtnActive: {
    backgroundColor: COLORS.indigoSoft,
    borderColor: COLORS.indigo,
  },
  langText: { color: COLORS.text, fontSize: 12, fontWeight: "600" },
  primaryBtn: {
    backgroundColor: COLORS.indigo,
    borderRadius: 12,
    padding: 15,
    alignItems: "center",
    marginTop: 4,
  },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  links: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  linkText: { color: COLORS.indigo, fontSize: 13, fontWeight: "600" },
  linkMuted: { color: COLORS.textMuted, fontSize: 13 },
});
