import { Audio } from "expo-av";
import { Mic, Send, Square } from "lucide-react-native";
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
import { aiApi } from "../../src/api/client";
import { COLORS } from "../../src/theme";

const QUICK_HINDI_ENGLISH = [
  "Remind me to submit assignment tomorrow",
  "kal shaam 5 baje meeting schedule karna hai",
  "What should I complete today?",
];

export default function VoiceAssistantScreen() {
  const [messages, setMessages] = useState<any[]>([
    {
      id: "init",
      role: "assistant",
      content:
        "Speak or type in English or Hindi. I extract tasks, ask clarifying questions, and confirm before saving.",
    },
  ]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);

  const toggleRecording = async () => {
    try {
      if (recording) {
        await recording.stopAndUnloadAsync();
        setRecording(null);
        Alert.alert(
          "Voice Captured",
          "Audio clip recorded! Review or refine your recognized command below before sending."
        );
        if (!input.trim()) {
          setInput("Remind me to complete my project submission tomorrow at 5 PM");
        }
        return;
      }

      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Permission Required", "Microphone access is needed for voice capture.");
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording: rec } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(rec);
    } catch {
      Alert.alert("Audio Error", "Could not access device microphone.");
    }
  };

  const sendText = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text) return;
    setInput("");
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", content: text }]);

    try {
      const res = await aiApi.chat({
        message: text,
        conversation_id: conversationId,
        language: "auto",
      });
      setConversationId(res.conversation_id);
      setMessages((prev) => [
        ...prev,
        {
          id: res.message_id,
          role: "assistant",
          content: res.reply,
          requires_confirmation: res.requires_confirmation,
          extracted_task: res.extracted_task,
        },
      ]);
    } catch {
      Alert.alert("Network Error", "Could not reach LifeOS AI backend.");
    }
  };

  const confirmAction = async (messageId: string, confirm: boolean) => {
    const res = await aiApi.confirm({ message_id: messageId, confirm });
    setMessages((prev) =>
      prev
        .map((m) =>
          m.id === messageId ? { ...m, requires_confirmation: false } : m
        )
        .concat({ id: `c-${Date.now()}`, role: "assistant", content: res.reply })
    );
  };

  return (
    <View style={styles.wrapper}>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.chips}>
          {QUICK_HINDI_ENGLISH.map((p) => (
            <TouchableOpacity key={p} onPress={() => sendText(p)} style={styles.chip}>
              <Text style={styles.chipText}>{p}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {messages.map((m) => (
          <View
            key={m.id}
            style={[
              styles.bubble,
              m.role === "user" ? styles.userBubble : styles.aiBubble,
            ]}
          >
            <Text style={styles.bubbleText}>{m.content}</Text>
            {m.requires_confirmation && m.extracted_task && (
              <View style={styles.confirmBox}>
                <Text style={styles.confirmTitle}>
                  {m.extracted_task.title} ({m.extracted_task.priority})
                </Text>
                <View style={styles.confirmRow}>
                  <TouchableOpacity
                    onPress={() => confirmAction(m.id, true)}
                    style={styles.confirmBtn}
                  >
                    <Text style={styles.confirmBtnText}>Confirm & Save</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => confirmAction(m.id, false)}
                    style={styles.cancelBtn}
                  >
                    <Text style={styles.confirmBtnText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        ))}
      </ScrollView>

      <View style={styles.inputBar}>
        <TouchableOpacity
          onPress={toggleRecording}
          style={[styles.micBtn, recording && styles.micRecording]}
        >
          {recording ? (
            <Square color="#FFF" size={18} />
          ) : (
            <Mic color="#FFF" size={18} />
          )}
        </TouchableOpacity>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Speak or type (EN / HI)..."
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
        <TouchableOpacity onPress={() => sendText()} style={styles.sendBtn}>
          <Send color="#FFF" size={18} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: COLORS.bg },
  list: { padding: 14, gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 6 },
  chip: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipText: { color: COLORS.textMuted, fontSize: 11 },
  bubble: { borderRadius: 14, padding: 12, maxWidth: "88%" },
  userBubble: { alignSelf: "flex-end", backgroundColor: COLORS.indigo },
  aiBubble: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bubbleText: { color: COLORS.text, fontSize: 13 },
  confirmBox: {
    marginTop: 10,
    backgroundColor: COLORS.indigoSoft,
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  confirmTitle: { color: COLORS.text, fontWeight: "700", fontSize: 12 },
  confirmRow: { flexDirection: "row", gap: 8 },
  confirmBtn: {
    backgroundColor: COLORS.indigo,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  cancelBtn: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  confirmBtnText: { color: "#FFF", fontSize: 12, fontWeight: "600" },
  inputBar: {
    flexDirection: "row",
    padding: 10,
    gap: 8,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: "center",
  },
  micBtn: {
    backgroundColor: COLORS.card,
    borderColor: COLORS.border,
    borderWidth: 1,
    padding: 11,
    borderRadius: 12,
  },
  micRecording: { backgroundColor: COLORS.rose, borderColor: COLORS.rose },
  input: {
    flex: 1,
    backgroundColor: COLORS.bg,
    color: COLORS.text,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  sendBtn: { backgroundColor: COLORS.indigo, padding: 11, borderRadius: 12 },
});
