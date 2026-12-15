from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.services import ai_service


def test_ai_chat_clarification_confirmation_and_hindi_voice(
    client: TestClient, auth_headers: dict
):
    # 1. Vague prompt triggers clarification without mutating tasks
    vague = client.post(
        "/api/ai/chat",
        headers=auth_headers,
        json={"message": "remind me"},
    )
    assert vague.status_code == 200
    assert vague.json()["clarification_needed"] is True
    assert vague.json()["requires_confirmation"] is False

    # 2. Clear command extracts structured task and requests confirmation
    chat = client.post(
        "/api/ai/chat",
        headers=auth_headers,
        json={"message": "Schedule a meeting at 5 PM tomorrow for Hackathon pitch"},
    )
    assert chat.status_code == 200
    body = chat.json()
    assert body["requires_confirmation"] is True
    assert body["extracted_task"]["due_time"] == "17:00"
    assert body["created_task"] is None

    # 3. User confirms action -> task is saved in DB
    confirm = client.post(
        "/api/ai/confirm",
        headers=auth_headers,
        json={"message_id": body["message_id"], "confirm": True},
    )
    assert confirm.status_code == 200
    assert confirm.json()["created_task"]["due_time"] == "17:00"

    # 4. Hindi voice-to-task extraction
    hindi = client.post(
        "/api/ai/extract-task",
        headers=auth_headers,
        json={
            "text": "kal shaam 6 baje assignment submit karna hai",
            "source": "voice",
            "save_immediately": True,
        },
    )
    assert hindi.status_code == 200
    assert hindi.json()["language_detected"] == "hi"
    assert hindi.json()["extracted_task"]["due_time"] == "18:00"
    assert hindi.json()["saved_task"]["source"] == "voice"

    # 5. Multipart voice audio upload endpoint
    voice_upload = client.post(
        "/api/ai/voice-to-task",
        headers=auth_headers,
        files={"audio": ("clip.m4a", b"FAKE_M4A_BYTES", "audio/mp4")},
        data={
            "transcript_hint": "Remind me to call mentor tomorrow at 11 AM",
            "language": "auto",
            "save_immediately": "false",
        },
    )
    assert voice_upload.status_code == 200
    vbody = voice_upload.json()
    assert "call mentor" in vbody["transcript"].lower()
    assert vbody["extraction"]["extracted_task"]["due_time"] == "11:00"


def test_smart_daily_planner_with_overdue_and_approval(
    client: TestClient, auth_headers: dict
):
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    today = date.today().isoformat()

    t1 = client.post(
        "/api/tasks",
        headers=auth_headers,
        json={"title": "Overdue Tax Filing", "priority": "high", "due_date": yesterday},
    ).json()
    t2 = client.post(
        "/api/tasks",
        headers=auth_headers,
        json={"title": "Team Sync", "priority": "medium", "due_date": today, "due_time": "14:00"},
    ).json()

    plan_resp = client.post(
        "/api/ai/plan-day",
        headers=auth_headers,
        json={"target_date": today, "include_weekly": True},
    )
    assert plan_resp.status_code == 200
    plan = plan_resp.json()
    assert plan["requires_user_approval"] is True
    assert len(plan["overdue_tasks"]) == 1
    assert plan["overdue_tasks"][0]["id"] == t1["id"]
    assert len(plan["suggested_schedule"]) >= 2

    # Verify original commitment was not silently mutated
    fetched_t2 = client.get(f"/api/tasks/{t2['id']}", headers=auth_headers).json()
    assert fetched_t2["scheduled_start"] is None

    # Apply approved schedule
    blocks = [
        {
            "task_id": b["task_id"],
            "scheduled_start": b["suggested_start"],
            "scheduled_end": b["suggested_end"],
        }
        for b in plan["suggested_schedule"]
    ]
    applied = client.post("/api/ai/apply-plan", headers=auth_headers, json={"blocks": blocks})
    assert applied.status_code == 200
    assert len(applied.json()) >= 2


def test_gemini_header_and_json_sanitization(monkeypatch):
    import asyncio
    import json

    captured = {}

    class DummyResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": "```json\n"
                                    + json.dumps(
                                        {
                                            "intent": "create_task",
                                            "language": "hi",
                                            "extracted_task": {
                                                "title": "Submit Lab Report",
                                                "priority": None,
                                                "estimated_minutes": None,
                                                "reminder_type": "invalid",
                                            },
                                        }
                                    )
                                    + "\n```"
                                }
                            ]
                        }
                    }
                ]
            }

    class DummyClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, headers=None, json=None):
            captured["url"] = url
            captured["headers"] = headers
            return DummyResp()

    monkeypatch.setattr(ai_service.settings, "AI_PROVIDER", "gemini")
    monkeypatch.setattr(ai_service.settings, "GEMINI_API_KEY", "test-gemini-key")
    monkeypatch.setattr(ai_service.httpx, "AsyncClient", DummyClient)

    result = asyncio.run(ai_service._call_llm_json("sys", "usr"))
    assert "?key=" not in captured["url"]
    assert captured["headers"]["x-goog-api-key"] == "test-gemini-key"
    sanitized = ai_service._sanitize_extracted_task(result["extracted_task"])
    assert sanitized is not None
    assert sanitized.priority == "medium"
    assert sanitized.estimated_minutes == 30
    assert sanitized.reminder_type == "none"
