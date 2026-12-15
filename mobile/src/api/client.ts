import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";

export const TOKEN_KEY = "lifeos_mobile_token";
const PRODUCTION_API_URL = "https://lifeos-ai-backend-2lz3.onrender.com/api";
const API_BASE =
  process.env.EXPO_PUBLIC_API_URL ||
  (typeof __DEV__ !== "undefined" && __DEV__
    ? "http://10.0.2.2:8000/api"
    : PRODUCTION_API_URL);

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 45000,
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authApi = {
  register: (data: {
    email: string;
    full_name: string;
    password: string;
    preferred_language?: string;
  }) => api.post("/auth/register", data).then((r) => r.data),
  login: (data: { email: string; password: string }) =>
    api.post("/auth/login", data).then((r) => r.data),
  logout: () => api.post("/auth/logout").then((r) => r.data),
  forgotPassword: (email: string) =>
    api.post("/auth/forgot-password", { email }).then((r) => r.data),
  me: () => api.get("/auth/me").then((r) => r.data),
  updateMe: (data: Record<string, unknown>) =>
    api.put("/auth/me", data).then((r) => r.data),
};

export const tasksApi = {
  list: (params?: Record<string, string>) =>
    api.get("/tasks", { params }).then((r) => r.data),
  create: (data: Record<string, unknown>) =>
    api.post("/tasks", data).then((r) => r.data),
  update: (id: string, data: Record<string, unknown>) =>
    api.put(`/tasks/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/tasks/${id}`).then((r) => r.data),
  sync: (changes: unknown[]) =>
    api.post("/tasks/sync", { changes }).then((r) => r.data),
};

export const aiApi = {
  chat: (data: {
    message: string;
    conversation_id?: string | null;
    language?: string;
    auto_confirm?: boolean;
  }) => api.post("/ai/chat", data).then((r) => r.data),
  confirm: (data: { message_id: string; confirm: boolean }) =>
    api.post("/ai/confirm", data).then((r) => r.data),
  extractTask: (data: {
    text: string;
    language?: string;
    source?: "ai_assistant" | "voice";
    save_immediately?: boolean;
  }) => api.post("/ai/extract-task", data).then((r) => r.data),
  voiceToTask: async (
    audioUri: string,
    transcriptHint?: string,
    language = "auto"
  ) => {
    const formData = new FormData();
    formData.append("audio", {
      uri: audioUri,
      name: `voice_${Date.now()}.m4a`,
      type: "audio/mp4",
    } as unknown as Blob);
    if (transcriptHint) {
      formData.append("transcript_hint", transcriptHint);
    }
    formData.append("language", language);
    return api
      .post("/ai/voice-to-task", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
  planDay: (data: { target_date?: string; include_weekly?: boolean }) =>
    api.post("/ai/plan-day", data).then((r) => r.data),
  applyPlan: (blocks: unknown[]) =>
    api.post("/ai/apply-plan", { blocks }).then((r) => r.data),
};

export const documentsApi = {
  list: () => api.get("/documents").then((r) => r.data),
  uploadImage: async (uri: string, filename: string, ocrTextOverride?: string) => {
    const formData = new FormData();
    formData.append("file", {
      uri,
      name: filename,
      type: "image/jpeg",
    } as unknown as Blob);
    if (ocrTextOverride) {
      formData.append("ocr_text_override", ocrTextOverride);
    }
    return api
      .post("/documents/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
  confirmTasks: (id: string, tasks: unknown[]) =>
    api.post(`/documents/${id}/confirm-tasks`, { tasks }).then((r) => r.data),
};

export const remindersApi = {
  list: () => api.get("/reminders").then((r) => r.data),
  create: (data: Record<string, unknown>) =>
    api.post("/reminders", data).then((r) => r.data),
  remove: (id: string) => api.delete(`/reminders/${id}`).then((r) => r.data),
  checkLocation: (latitude: number, longitude: number) =>
    api
      .post("/reminders/check-location", { latitude, longitude })
      .then((r) => r.data),
};

export const analyticsApi = {
  overview: () => api.get("/analytics/overview").then((r) => r.data),
};

export const notificationsApi = {
  list: () => api.get("/notifications").then((r) => r.data),
  markRead: (id: string) =>
    api.put(`/notifications/${id}/read`).then((r) => r.data),
  registerDevice: (expo_push_token: string, platform = "android") =>
    api
      .post("/notifications/register-device", { expo_push_token, platform })
      .then((r) => r.data),
};
