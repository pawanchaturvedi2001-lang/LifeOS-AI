# LifeOS AI — REST API Reference

Base URL: `/api` (Interactive Swagger UI available at `/docs`)

## Authentication
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register user & return JWT |
| `POST` | `/api/auth/login` | Authenticate user & return JWT |
| `POST` | `/api/auth/logout` | Revoke active JWT session |
| `POST` | `/api/auth/forgot-password` | Generate password reset token |
| `POST` | `/api/auth/reset-password` | Reset password with token |
| `GET` | `/api/auth/me` | Fetch authenticated user profile |
| `PUT` | `/api/auth/me` | Update name, language, timezone, notification prefs |

## Tasks & Offline Sync
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/tasks` | List tasks (`status`, `priority`, `search`, `due_date`) |
| `POST` | `/api/tasks` | Create a new task |
| `GET` | `/api/tasks/{id}` | Retrieve task details |
| `PUT` | `/api/tasks/{id}` | Update task fields or completion status |
| `DELETE` | `/api/tasks/{id}` | Delete task |
| `POST` | `/api/tasks/sync` | Synchronize offline client task mutations |

## AI Assistant, Voice & Smart Planner
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/ai/chat` | Conversational assistant with structured task extraction & confirmation |
| `POST` | `/api/ai/confirm` | Confirm or cancel a pending AI action |
| `POST` | `/api/ai/extract-task` | Extract structured task JSON from English/Hindi text or voice transcript |
| `POST` | `/api/ai/voice-to-task` | Upload mobile/web voice audio (or transcript hint) for English/Hindi speech-to-task extraction |
| `POST` | `/api/ai/plan-day` | Generate prioritized daily focus schedule & 7-day roadmap |
| `POST` | `/api/ai/apply-plan` | Persist user-approved schedule blocks |
| `GET` | `/api/ai/conversations` | List recent assistant conversations |

## Documents & OCR
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/documents/upload` | Upload image/PDF/text, run OCR, return suggested tasks |
| `GET` | `/api/documents` | List user documents |
| `GET` | `/api/documents/{id}` | Get document metadata, OCR text, and suggestions |
| `POST` | `/api/documents/{id}/confirm-tasks` | Save confirmed suggested tasks |
| `DELETE` | `/api/documents/{id}` | Delete document |

## Reminders & Geofencing
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/reminders` | List time and location reminders |
| `POST` | `/api/reminders` | Create time or geofence reminder |
| `PUT` | `/api/reminders/{id}` | Update reminder |
| `DELETE` | `/api/reminders/{id}` | Delete reminder |
| `POST` | `/api/reminders/check-location` | Evaluate coordinates against active geofences |

## Analytics & Notifications
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/analytics/overview` | Completion rate, overdue count, streak, priority breakdown |
| `GET` | `/api/analytics/weekly` | 7-day created vs completed productivity series |
| `GET` | `/api/analytics/activity` | Daily activity audit timeline |
| `GET` | `/api/notifications` | List in-app notifications |
| `PUT` | `/api/notifications/{id}/read` | Mark notification read |
| `POST` | `/api/notifications/register-device` | Register Expo push token |
| `GET` | `/api/health` | Service, database, and AI provider health check |
