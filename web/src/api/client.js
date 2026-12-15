import axios from "axios";

export function resolveApiBase(rawUrl = import.meta.env.VITE_API_URL) {
  const trimmed = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!trimmed) return "/api";
  if (trimmed.endsWith("/api")) return trimmed;
  return `${trimmed}/api`;
}

const API_BASE = resolveApiBase();

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("lifeos_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      if (path.startsWith("/app")) {
        localStorage.removeItem("lifeos_token");
      }
    }
    return Promise.reject(error);
  }
);

export const healthApi = {
  check: () => api.get("/health").then((r) => r.data),
};

export const authApi = {
  register: (data) => api.post("/auth/register", data).then((r) => r.data),
  login: (data) => api.post("/auth/login", data).then((r) => r.data),
  logout: () => api.post("/auth/logout").then((r) => r.data),
  forgotPassword: (email) =>
    api.post("/auth/forgot-password", { email }).then((r) => r.data),
  resetPassword: (data) => api.post("/auth/reset-password", data).then((r) => r.data),
  me: () => api.get("/auth/me").then((r) => r.data),
  updateMe: (data) => api.put("/auth/me", data).then((r) => r.data),
};

export const tasksApi = {
  list: (params) => api.get("/tasks", { params }).then((r) => r.data),
  create: (data) => api.post("/tasks", data).then((r) => r.data),
  update: (id, data) => api.put(`/tasks/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/tasks/${id}`).then((r) => r.data),
  sync: (changes) => api.post("/tasks/sync", { changes }).then((r) => r.data),
};

export const aiApi = {
  chat: (data) => api.post("/ai/chat", data).then((r) => r.data),
  confirm: (data) => api.post("/ai/confirm", data).then((r) => r.data),
  extractTask: (data) => api.post("/ai/extract-task", data).then((r) => r.data),
  voiceToTask: (audioBlob, transcriptHint = "", language = "auto") => {
    const formData = new FormData();
    formData.append("audio", audioBlob, `voice_${Date.now()}.webm`);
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
  planDay: (data) => api.post("/ai/plan-day", data).then((r) => r.data),
  applyPlan: (blocks) => api.post("/ai/apply-plan", { blocks }).then((r) => r.data),
  conversations: () => api.get("/ai/conversations").then((r) => r.data),
};

export const documentsApi = {
  list: () => api.get("/documents").then((r) => r.data),
  upload: (file, ocrTextOverride = "") => {
    const formData = new FormData();
    formData.append("file", file);
    if (ocrTextOverride) {
      formData.append("ocr_text_override", ocrTextOverride);
    }
    return api
      .post("/documents/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
  confirmTasks: (id, tasks) =>
    api.post(`/documents/${id}/confirm-tasks`, { tasks }).then((r) => r.data),
  remove: (id) => api.delete(`/documents/${id}`).then((r) => r.data),
};

export const remindersApi = {
  list: () => api.get("/reminders").then((r) => r.data),
  create: (data) => api.post("/reminders", data).then((r) => r.data),
  update: (id, data) => api.put(`/reminders/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/reminders/${id}`).then((r) => r.data),
  checkLocation: (latitude, longitude) =>
    api.post("/reminders/check-location", { latitude, longitude }).then((r) => r.data),
};

export const analyticsApi = {
  overview: () => api.get("/analytics/overview").then((r) => r.data),
  weekly: () => api.get("/analytics/weekly").then((r) => r.data),
  activity: (limit = 25) =>
    api.get("/analytics/activity", { params: { limit } }).then((r) => r.data),
};

export const notificationsApi = {
  list: () => api.get("/notifications").then((r) => r.data),
  markRead: (id) => api.put(`/notifications/${id}/read`).then((r) => r.data),
};
