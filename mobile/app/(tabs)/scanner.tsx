import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { Camera, Image as ImageIcon } from "lucide-react-native";
import { useRef, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { documentsApi } from "../../src/api/client";
import { COLORS } from "../../src/theme";

export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const [ocrNote, setOcrNote] = useState("");
  const [scannedDoc, setScannedDoc] = useState<any>(null);
  const [uploading, setUploading] = useState(false);

  const uploadUri = async (uri: string, filename: string) => {
    setUploading(true);
    try {
      const doc = await documentsApi.uploadImage(uri, filename, ocrNote);
      setScannedDoc(doc);
      setOcrNote("");
    } catch {
      Alert.alert("Scan Failed", "Unable to upload scanned image to backend.");
    } finally {
      setUploading(false);
    }
  };

  const capturePhoto = async () => {
    if (!cameraRef.current) return;
    const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
    if (photo?.uri) {
      await uploadUri(photo.uri, `scan_${Date.now()}.jpg`);
    }
  };

  const pickFromGallery = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      await uploadUri(res.assets[0].uri, `upload_${Date.now()}.jpg`);
    }
  };

  const confirmTasks = async () => {
    if (!scannedDoc) return;
    const res = await documentsApi.confirmTasks(
      scannedDoc.id,
      scannedDoc.suggested_tasks
    );
    Alert.alert("Tasks Created", `Saved ${res.created_tasks.length} task(s).`);
    setScannedDoc(null);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {!permission?.granted ? (
        <View style={styles.permCard}>
          <Text style={styles.permText}>
            Camera permission lets LifeOS scan notes, receipts, and schedules.
          </Text>
          <TouchableOpacity onPress={requestPermission} style={styles.primaryBtn}>
            <Text style={styles.btnText}>Grant Camera Access</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.cameraBox}>
          <CameraView ref={cameraRef} style={styles.camera} facing="back" />
        </View>
      )}

      <TextInput
        placeholder="Optional OCR note (e.g. Lab exam 2026-12-20 10:00 AM)"
        placeholderTextColor={COLORS.textMuted}
        value={ocrNote}
        onChangeText={setOcrNote}
        style={styles.input}
      />

      <View style={styles.btnRow}>
        <TouchableOpacity
          onPress={capturePhoto}
          disabled={!permission?.granted || uploading}
          style={[styles.primaryBtn, { flex: 1 }]}
        >
          <Camera color="#FFF" size={16} />
          <Text style={styles.btnText}>{uploading ? "Scanning..." : "Capture"}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={pickFromGallery}
          disabled={uploading}
          style={[styles.secondaryBtn, { flex: 1 }]}
        >
          <ImageIcon color={COLORS.text} size={16} />
          <Text style={styles.btnText}>Gallery</Text>
        </TouchableOpacity>
      </View>

      {scannedDoc && (
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>{scannedDoc.filename}</Text>
          <Text style={styles.ocrText}>{scannedDoc.extracted_text}</Text>
          <Text style={styles.subHeader}>Suggested Tasks:</Text>
          {(scannedDoc.suggested_tasks || []).map((t: any, idx: number) => (
            <Text key={idx} style={styles.taskLine}>
              • {t.title} ({t.priority})
            </Text>
          ))}
          <TouchableOpacity onPress={confirmTasks} style={styles.primaryBtn}>
            <Text style={styles.btnText}>Confirm & Save Tasks</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: COLORS.bg, flexGrow: 1 },
  permCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  permText: { color: COLORS.textMuted, fontSize: 13 },
  cameraBox: { height: 240, borderRadius: 16, overflow: "hidden" },
  camera: { flex: 1 },
  input: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    color: COLORS.text,
    fontSize: 13,
  },
  btnRow: { flexDirection: "row", gap: 10 },
  primaryBtn: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: COLORS.indigo,
    padding: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtn: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: { color: "#FFF", fontWeight: "700", fontSize: 13 },
  resultCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  resultTitle: { color: COLORS.text, fontWeight: "700", fontSize: 14 },
  ocrText: { color: COLORS.textMuted, fontSize: 12 },
  subHeader: { color: COLORS.cyan, fontWeight: "700", fontSize: 12, marginTop: 4 },
  taskLine: { color: COLORS.text, fontSize: 12 },
});
