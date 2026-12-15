import base64
from datetime import date, datetime, timedelta, timezone
import json
from pathlib import Path
import re
from typing import Any, Dict, List, Optional, Tuple

import httpx
from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.logging_config import get_logger
from app.models import Conversation, ConversationMessage, Reminder, Task
from app.schemas.ai import (
    AIChatRequest,
    AIChatResponse,
    AIConfirmActionRequest,
    AIExtractTaskRequest,
    AIExtractTaskResponse,
    ExtractedTaskPayload,
    VoiceToTaskResponse,
)
from app.schemas.task import TaskCreate, TaskResponse
from app.services.activity_service import log_activity
from app.services.task_service import create_task, list_tasks

logger = get_logger(__name__)
settings = get_settings()


def _detect_language(text: str, requested: str = "auto") -> str:
    if requested in ("en", "hi"):
        return requested
    if re.search(r"[\u0900-\u097F]", text):
        return "hi"
    hinglish_markers = (
        "kal ",
        "aaj ",
        "subah",
        "shaam",
        "baje",
        "karna",
        "yaad",
        "mujhe",
        "mera",
        "meri",
        "batao",
    )
    lower = f" {text.lower()} "
    if any(marker in lower for marker in hinglish_markers):
        return "hi"
    return "en"


def _parse_relative_date(text: str, today: date) -> Optional[str]:
    lower = text.lower()
    if any(w in lower for w in ("today", "aaj", "आज")):
        return today.isoformat()
    if any(w in lower for w in ("tomorrow", "kal", "कल")):
        return (today + timedelta(days=1)).isoformat()
    if "day after tomorrow" in lower or "parso" in lower or "परसों" in lower:
        return (today + timedelta(days=2)).isoformat()

    weekdays = {
        "monday": 0,
        "somwar": 0,
        "tuesday": 1,
        "mangalwar": 1,
        "wednesday": 2,
        "budhwar": 2,
        "thursday": 3,
        "guruwar": 3,
        "friday": 4,
        "shukrawar": 4,
        "saturday": 5,
        "shanivar": 5,
        "sunday": 6,
        "ravivar": 6,
    }
    for name, target_wd in weekdays.items():
        if name in lower:
            days_ahead = (target_wd - today.weekday()) % 7
            if f"next {name}" in lower or days_ahead == 0:
                days_ahead = days_ahead + 7 if days_ahead == 0 else days_ahead
                if f"next {name}" in lower and days_ahead < 7:
                    days_ahead += 7
            return (today + timedelta(days=days_ahead)).isoformat()

    iso_match = re.search(r"\b(\d{4}-\d{2}-\d{2})\b", text)
    if iso_match:
        return iso_match.group(1)
    return None


def _parse_time_str(text: str) -> Optional[str]:
    lower = text.lower()
    match = re.search(r"\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b", lower)
    if match:
        hour = int(match.group(1))
        minute = int(match.group(2) or 0)
        ampm = match.group(3)
        if ampm == "pm" and hour != 12:
            hour += 12
        elif ampm == "am" and hour == 12:
            hour = 0
        if 0 <= hour <= 23 and 0 <= minute <= 59:
            return f"{hour:02d}:{minute:02d}"

    hindi_match = re.search(r"(\d{1,2})\s*(?:baje|बजे)", lower)
    if hindi_match:
        hour = int(hindi_match.group(1))
        if any(w in lower for w in ("shaam", "evening", "raat", "शाम", "रात")) and hour < 12:
            hour += 12
        if 0 <= hour <= 23:
            return f"{hour:02d}:00"

    match_24 = re.search(r"\b([01]?\d|2[0-3]):([0-5]\d)\b", text)
    if match_24:
        return f"{int(match_24.group(1)):02d}:{int(match_24.group(2)):02d}"
    return None


def _infer_priority(text: str) -> str:
    lower = text.lower()
    if any(w in lower for w in ("urgent", "asap", "immediately", "critical", "तुरंत", "जरूरी")):
        return "urgent"
    if any(w in lower for w in ("high", "important", "deadline", "exam", "submission", "meeting", "प्रोजेक्ट")):
        return "high"
    if any(w in lower for w in ("low", "whenever", "someday", "optional")):
        return "low"
    return "medium"


def _infer_category(text: str) -> str:
    lower = text.lower()
    if any(w in lower for w in ("meeting", "call", "sync", "standup", "client", "मीटिंग")):
        return "work"
    if any(w in lower for w in ("assignment", "exam", "study", "lecture", "project", "submission", "असाइनमेंट")):
        return "study"
    if any(w in lower for w in ("buy", "grocery", "milk", "pharmacy", "mall", "shop", "market")):
        return "errands"
    if any(w in lower for w in ("gym", "doctor", "workout", "medicine", "health")):
        return "health"
    return "general"


def _clean_task_title(text: str) -> str:
    cleaned = text.strip()
    prefixes = [
        r"^(?:please\s+)?remind\s+me\s+to\s+",
        r"^(?:please\s+)?create\s+(?:a\s+)?task\s+(?:to|for)\s+",
        r"^(?:please\s+)?add\s+(?:a\s+)?task\s+(?:to|for)\s+",
        r"^(?:please\s+)?schedule\s+(?:a\s+)?",
        r"^(?:mujhe\s+)?yaad\s+dilana\s+(?:ki\s+)?",
        r"^(?:कल|आज)\s+",
    ]
    for pat in prefixes:
        cleaned = re.sub(pat, "", cleaned, flags=re.IGNORECASE).strip()

    suffixes = [
        r"\s+(?:by|on|at|before)\s+(?:today|tomorrow|next\s+\w+|\d{4}-\d{2}-\d{2}|[0-9:]+\s*(?:am|pm)?).*$",
        r"\s+(?:today|tomorrow)\s*$",
        r"\s+(?:kal|aaj)\s*(?:subah|shaam)?\s*(?:\d+\s*baje)?.*$",
    ]
    for pat in suffixes:
        candidate = re.sub(pat, "", cleaned, flags=re.IGNORECASE).strip()
        if len(candidate) >= 3:
            cleaned = candidate

    cleaned = cleaned.strip(" .!?,-")
    if cleaned:
        return cleaned[0].upper() + cleaned[1:]
    return ""


def _strip_json_fences(raw: str) -> str:
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def _sanitize_extracted_task(raw: Any) -> Optional[ExtractedTaskPayload]:
    if not isinstance(raw, dict) or not raw.get("title"):
        return None
    data = dict(raw)
    valid_priorities = {"low", "medium", "high", "urgent"}
    valid_reminders = {"none", "time", "location"}

    if data.get("priority") not in valid_priorities:
        data["priority"] = "medium"
    if data.get("reminder_type") not in valid_reminders:
        data["reminder_type"] = "none"
    if not data.get("category"):
        data["category"] = "general"
    if not isinstance(data.get("estimated_minutes"), int) or data["estimated_minutes"] <= 0:
        data["estimated_minutes"] = 30
    if not data.get("language"):
        data["language"] = "en"
    return ExtractedTaskPayload(**data)


async def _call_llm_json(system_prompt: str, user_prompt: str) -> Optional[Dict[str, Any]]:
    """Call Gemini or OpenAI REST API if keys are configured; return parsed JSON or None."""
    provider = settings.AI_PROVIDER.lower()

    if provider == "gemini" and settings.GEMINI_API_KEY:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.GEMINI_MODEL}:generateContent"
        )
        headers = {"x-goog-api-key": settings.GEMINI_API_KEY}
        body = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "temperature": 0.2,
            },
        }
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(url, headers=headers, json=body)
                resp.raise_for_status()
                data = resp.json()
                raw = data["candidates"][0]["content"]["parts"][0]["text"]
                return json.loads(_strip_json_fences(raw))
        except Exception as exc:
            logger.warning("Gemini API fallback triggered (%s)", type(exc).__name__)

    if settings.OPENAI_API_KEY:
        url = "https://api.openai.com/v1/chat/completions"
        headers = {"Authorization": f"Bearer {settings.OPENAI_API_KEY}"}
        body = {
            "model": settings.OPENAI_MODEL,
            "response_format": {"type": "json_object"},
            "temperature": 0.2,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(url, headers=headers, json=body)
                resp.raise_for_status()
                data = resp.json()
                raw = data["choices"][0]["message"]["content"]
                return json.loads(raw)
        except Exception as exc:
            logger.warning("OpenAI API fallback triggered: %s", exc)

    return None


def _heuristic_nlu(text: str, language: str = "auto") -> Dict[str, Any]:
    lang = _detect_language(text, language)
    lower = text.lower().strip()
    today = date.today()

    if any(
        phrase in lower
        for phrase in (
            "pending tasks",
            "show my tasks",
            "list tasks",
            "what are my tasks",
            "pending work",
            "पेंडिंग",
            "baki kaam",
        )
    ):
        return {
            "intent": "list_pending",
            "language": lang,
            "confidence": 0.94,
            "clarification_needed": False,
            "clarification_question": None,
            "requires_confirmation": False,
            "reply": "Here are your current pending tasks."
            if lang == "en"
            else "ये आपके पेंडिंग कार्य हैं।",
            "extracted_task": None,
        }

    if any(
        phrase in lower
        for phrase in (
            "what should i complete today",
            "plan my day",
            "today's plan",
            "what should i do today",
            "aaj kya karna",
            "आज क्या करना",
        )
    ):
        return {
            "intent": "plan_today",
            "language": lang,
            "confidence": 0.92,
            "clarification_needed": False,
            "clarification_question": None,
            "requires_confirmation": False,
            "reply": "Here is your prioritized focus plan for today."
            if lang == "en"
            else "आज के लिए आपकी प्राथमिकता सूची तैयार है।",
            "extracted_task": None,
        }

    vague_triggers = {
        "remind me",
        "create a task",
        "add task",
        "schedule",
        "do it",
        "remind me to do it",
        "schedule a meeting",
        "task",
        "याद दिलाओ",
    }
    due_date = _parse_relative_date(text, today)
    due_time = _parse_time_str(text)
    title = _clean_task_title(text)

    if lower in vague_triggers or len(title.split()) < 2 and len(title) < 5:
        question = (
            "Sure—what specifically would you like me to schedule or remind you about, and for when?"
            if lang == "en"
            else "बिल्कुल—कृपया बताएं कि आपको किस कार्य की याद दिलानी है और किस समय के लिए?"
        )
        return {
            "intent": "clarify",
            "language": lang,
            "confidence": 0.6,
            "clarification_needed": True,
            "clarification_question": question,
            "requires_confirmation": False,
            "reply": question,
            "extracted_task": None,
        }

    is_meeting = any(w in lower for w in ("meeting", "call", "sync", "मीटिंग"))
    is_reminder = any(w in lower for w in ("remind", "yaad", "याद"))
    is_location = any(w in lower for w in ("when i reach", "when i arrive", "at the ", "near "))

    if is_meeting and not due_date and not due_time:
        question = (
            f"Got it: '{title}'. What date and time should I schedule this meeting for?"
            if lang == "en"
            else f"समझ गया: '{title}'। यह मीटिंग किस दिन और समय पर रखनी है?"
        )
        return {
            "intent": "clarify",
            "language": lang,
            "confidence": 0.72,
            "clarification_needed": True,
            "clarification_question": question,
            "requires_confirmation": False,
            "reply": question,
            "extracted_task": {
                "title": title,
                "due_date": None,
                "due_time": None,
                "priority": _infer_priority(text),
                "category": "work",
                "estimated_minutes": 45,
                "reminder_type": "time",
                "language": lang,
            },
        }

    intent = (
        "schedule_meeting"
        if is_meeting
        else ("create_reminder" if is_reminder else "create_task")
    )
    priority = _infer_priority(text)
    category = _infer_category(text)
    if is_meeting and not title.lower().startswith("meeting"):
        title = f"Meeting: {title}" if "meeting" not in title.lower() else title

    extracted = {
        "title": title,
        "description": f"Captured via LifeOS AI ({lang}): {text.strip()}",
        "due_date": due_date or (today + timedelta(days=1) if is_reminder else today).isoformat(),
        "due_time": due_time,
        "priority": priority,
        "category": category,
        "estimated_minutes": 45 if is_meeting else 30,
        "reminder_type": "location" if is_location else ("time" if (due_time or is_reminder) else "none"),
        "location_name": None,
        "language": lang,
    }

    when_str = extracted["due_date"] + (
        f" at {extracted['due_time']}" if extracted["due_time"] else ""
    )
    reply = (
        f"I understood: **{extracted['title']}** ({extracted['priority']} priority, due {when_str}). Should I save this?"
        if lang == "en"
        else f"मैंने समझा: **{extracted['title']}** ({extracted['priority']} प्राथमिकता, {when_str})। क्या मैं इसे सेव कर दूं?"
    )

    return {
        "intent": intent,
        "language": lang,
        "confidence": 0.91,
        "clarification_needed": False,
        "clarification_question": None,
        "requires_confirmation": True,
        "reply": reply,
        "extracted_task": extracted,
    }


async def extract_task_from_text(
    db: Session, user_id: str, payload: AIExtractTaskRequest
) -> AIExtractTaskResponse:
    today_str = date.today().isoformat()
    system_prompt = (
        "You are LifeOS AI NLU engine supporting English and Hindi (including Hinglish). "
        f"Today's date is {today_str}. Return strict JSON with keys: "
        "intent (create_task|schedule_meeting|create_reminder|clarify), language (en|hi), "
        "confidence (0-1), clarification_needed (bool), clarification_question (string|null), "
        "extracted_task ({title, description, due_date YYYY-MM-DD|null, due_time HH:MM|null, "
        "priority low|medium|high|urgent, category, estimated_minutes, reminder_type none|time|location, language})."
    )
    llm_result = await _call_llm_json(system_prompt, payload.text)
    parsed = llm_result if llm_result and "intent" in llm_result else _heuristic_nlu(
        payload.text, payload.language
    )

    extracted = _sanitize_extracted_task(parsed.get("extracted_task"))
    saved_task = None

    if payload.save_immediately and extracted and not parsed.get("clarification_needed"):
        due_date_val = None
        if extracted.due_date:
            try:
                due_date_val = date.fromisoformat(extracted.due_date)
            except ValueError:
                due_date_val = None
        created = create_task(
            db,
            user_id,
            TaskCreate(
                title=extracted.title,
                description=extracted.description,
                priority=extracted.priority,
                category=extracted.category,
                due_date=due_date_val,
                due_time=extracted.due_time,
                estimated_minutes=extracted.estimated_minutes,
                source=payload.source,
            ),
        )
        saved_task = TaskResponse.model_validate(created)

    return AIExtractTaskResponse(
        intent=parsed.get("intent", "create_task"),
        language_detected=parsed.get("language", "en"),
        confidence=float(parsed.get("confidence", 0.85)),
        clarification_needed=bool(parsed.get("clarification_needed", False)),
        clarification_question=parsed.get("clarification_question"),
        extracted_task=extracted,
        saved_task=saved_task,
    )


async def handle_ai_chat(
    db: Session, user_id: str, payload: AIChatRequest
) -> AIChatResponse:
    conversation: Optional[Conversation] = None
    if payload.conversation_id:
        conversation = (
            db.query(Conversation)
            .filter(
                Conversation.id == payload.conversation_id,
                Conversation.user_id == user_id,
            )
            .first()
        )
    if not conversation:
        conversation = Conversation(
            user_id=user_id,
            title=payload.message[:60].strip(),
        )
        db.add(conversation)
        db.flush()

    user_msg = ConversationMessage(
        conversation_id=conversation.id,
        role="user",
        content=payload.message.strip(),
    )
    db.add(user_msg)
    db.flush()

    today_str = date.today().isoformat()
    system_prompt = (
        "You are LifeOS AI Personal Assistant. Understand English and Hindi. "
        f"Today is {today_str}. Return strict JSON: "
        "{intent: create_task|schedule_meeting|create_reminder|list_pending|plan_today|clarify|general_chat, "
        "language: en|hi, clarification_needed: bool, clarification_question: string|null, "
        "requires_confirmation: bool, reply: string, extracted_task: {title, description, due_date, "
        "due_time, priority, category, estimated_minutes, reminder_type, language}|null}."
    )
    llm_result = await _call_llm_json(system_prompt, payload.message)
    parsed = llm_result if llm_result and "intent" in llm_result else _heuristic_nlu(
        payload.message, payload.language
    )

    intent = parsed.get("intent", "general_chat")
    extracted = _sanitize_extracted_task(parsed.get("extracted_task"))
    clarification_needed = bool(parsed.get("clarification_needed", False))
    requires_confirmation = bool(
        parsed.get(
            "requires_confirmation",
            extracted is not None
            and not clarification_needed
            and intent in ("create_task", "schedule_meeting", "create_reminder"),
        )
    )
    if (
        extracted is not None
        and not clarification_needed
        and intent in ("create_task", "schedule_meeting", "create_reminder")
    ):
        requires_confirmation = True
    reply = parsed.get("reply") or "How can I help organize your day?"

    pending_tasks: List[TaskResponse] = []
    created_task: Optional[TaskResponse] = None

    if intent in ("list_pending", "plan_today"):
        tasks = list_tasks(db, user_id, status_filter="pending")
        if intent == "plan_today":
            today = date.today()
            priority_rank = {"urgent": 0, "high": 1, "medium": 2, "low": 3}
            tasks = sorted(
                tasks,
                key=lambda t: (
                    0 if (t.due_date and t.due_date <= today) else 1,
                    priority_rank.get(t.priority, 2),
                    t.due_date or date.max,
                ),
            )[:5]
        pending_tasks = [TaskResponse.model_validate(t) for t in tasks]
        if not pending_tasks:
            reply = "You have zero pending tasks right now! Want to capture a new goal?"
        else:
            titles = ", ".join(t.title for t in pending_tasks[:3])
            reply = f"{reply} Top items: {titles}."

    if payload.auto_confirm and extracted and not clarification_needed:
        created_task = _persist_extracted_action(db, user_id, extracted)
        requires_confirmation = False
        reply = f"Saved task '{created_task.title}' to your LifeOS workspace."

    assistant_msg = ConversationMessage(
        conversation_id=conversation.id,
        role="assistant",
        content=reply,
        intent=intent,
        structured_data=extracted.model_dump() if extracted else {},
        requires_confirmation=requires_confirmation,
        confirmed=created_task is not None,
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return AIChatResponse(
        conversation_id=conversation.id,
        message_id=assistant_msg.id,
        reply=reply,
        intent=intent,
        requires_confirmation=requires_confirmation,
        clarification_needed=clarification_needed,
        clarification_question=parsed.get("clarification_question"),
        extracted_task=extracted,
        pending_tasks=pending_tasks,
        created_task=created_task,
        structured_data=assistant_msg.structured_data or {},
    )


def _persist_extracted_action(
    db: Session, user_id: str, extracted: ExtractedTaskPayload
) -> TaskResponse:
    due_date_val = None
    if extracted.due_date:
        try:
            due_date_val = date.fromisoformat(extracted.due_date)
        except ValueError:
            due_date_val = None

    task = create_task(
        db,
        user_id,
        TaskCreate(
            title=extracted.title,
            description=extracted.description,
            priority=extracted.priority,
            category=extracted.category,
            due_date=due_date_val,
            due_time=extracted.due_time,
            estimated_minutes=extracted.estimated_minutes,
            source="ai_assistant",
        ),
    )

    if extracted.reminder_type == "time" and due_date_val:
        hour, minute = 9, 0
        if extracted.due_time and ":" in extracted.due_time:
            try:
                h_str, m_str = extracted.due_time.split(":")
                hour, minute = int(h_str), int(m_str)
            except ValueError:
                pass
        remind_dt = datetime(
            due_date_val.year,
            due_date_val.month,
            due_date_val.day,
            hour,
            minute,
            tzinfo=timezone.utc,
        )
        reminder = Reminder(
            user_id=user_id,
            task_id=task.id,
            title=f"Reminder: {task.title}",
            reminder_type="time",
            remind_at=remind_dt,
        )
        db.add(reminder)
        db.commit()

    return TaskResponse.model_validate(task)


def confirm_ai_action(
    db: Session, user_id: str, payload: AIConfirmActionRequest
) -> AIChatResponse:
    msg = (
        db.query(ConversationMessage)
        .join(Conversation, Conversation.id == ConversationMessage.conversation_id)
        .filter(
            ConversationMessage.id == payload.message_id,
            Conversation.user_id == user_id,
        )
        .first()
    )
    if not msg:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assistant action message not found.",
        )

    if not payload.confirm:
        msg.requires_confirmation = False
        msg.confirmed = False
        db.commit()
        return AIChatResponse(
            conversation_id=msg.conversation_id,
            message_id=msg.id,
            reply="Okay, I cancelled that action without modifying your tasks.",
            intent=msg.intent or "cancelled",
            requires_confirmation=False,
        )

    if msg.confirmed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This action has already been confirmed.",
        )

    data = payload.overrides or ExtractedTaskPayload(**(msg.structured_data or {}))
    created_task = _persist_extracted_action(db, user_id, data)
    msg.confirmed = True
    msg.requires_confirmation = False

    log_activity(
        db,
        user_id=user_id,
        action_type="ai_action_confirmed",
        entity_type="task",
        entity_id=created_task.id,
        summary=f"Confirmed AI task: {created_task.title}",
    )
    db.commit()

    return AIChatResponse(
        conversation_id=msg.conversation_id,
        message_id=msg.id,
        reply=f"Confirmed and saved: '{created_task.title}'.",
        intent=msg.intent or "create_task",
        requires_confirmation=False,
        extracted_task=data,
        created_task=created_task,
    )


def get_user_conversations(db: Session, user_id: str) -> List[Conversation]:
    return (
        db.query(Conversation)
        .filter(Conversation.user_id == user_id)
        .order_by(Conversation.updated_at.desc())
        .limit(20)
        .all()
    )


async def _transcribe_audio_with_ai(
    audio_bytes: bytes, mime_type: str, filename: str
) -> Optional[str]:
    """Transcribe English or Hindi voice audio using Gemini multimodal or OpenAI Whisper."""
    if settings.AI_PROVIDER.lower() == "gemini" and settings.GEMINI_API_KEY:
        b64 = base64.b64encode(audio_bytes).decode("ascii")
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.GEMINI_MODEL}:generateContent"
        )
        headers = {"x-goog-api-key": settings.GEMINI_API_KEY}
        body = {
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {
                            "text": (
                                "Transcribe this spoken audio verbatim in its original language "
                                "(English or Hindi). Return only the spoken text."
                            )
                        },
                        {"inline_data": {"mime_type": mime_type, "data": b64}},
                    ],
                }
            ]
        }
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(url, headers=headers, json=body)
                resp.raise_for_status()
                data = resp.json()
                return data["candidates"][0]["content"]["parts"][0]["text"].strip()
        except Exception as exc:
            logger.warning("Gemini audio transcription fallback triggered (%s)", type(exc).__name__)

    if settings.OPENAI_API_KEY:
        url = "https://api.openai.com/v1/audio/transcriptions"
        headers = {"Authorization": f"Bearer {settings.OPENAI_API_KEY}"}
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(
                    url,
                    headers=headers,
                    data={"model": "whisper-1"},
                    files={"file": (filename, audio_bytes, mime_type)},
                )
                resp.raise_for_status()
                return resp.json().get("text", "").strip()
        except Exception as exc:
            logger.warning("OpenAI Whisper transcription fallback triggered: %s", exc)

    return None


async def process_voice_audio(
    db: Session,
    user_id: str,
    *,
    audio: Optional[UploadFile] = None,
    transcript_hint: Optional[str] = None,
    language: str = "auto",
    save_immediately: bool = False,
) -> VoiceToTaskResponse:
    """Transcribe uploaded audio (or process transcript hint) and extract structured task data."""
    transcript = (transcript_hint or "").strip()

    if audio is not None:
        raw_bytes = await audio.read()
        if len(raw_bytes) > 15 * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Audio file exceeds 15 MB limit.",
            )
        filename = Path(audio.filename or "voice.m4a").name
        ext = Path(filename).suffix.lower()
        mime_map = {
            ".m4a": "audio/mp4",
            ".mp4": "audio/mp4",
            ".wav": "audio/wav",
            ".mp3": "audio/mpeg",
            ".webm": "audio/webm",
            ".ogg": "audio/ogg",
        }
        mime_type = audio.content_type or mime_map.get(ext, "audio/mp4")
        ai_transcript = await _transcribe_audio_with_ai(raw_bytes, mime_type, filename)
        if ai_transcript:
            transcript = ai_transcript

    if not transcript:
        return VoiceToTaskResponse(
            transcript="",
            extraction=AIExtractTaskResponse(
                intent="clarify",
                language_detected=language if language in ("en", "hi") else "en",
                confidence=0.0,
                clarification_needed=True,
                clarification_question=(
                    "Audio captured. Configure GEMINI_API_KEY or OPENAI_API_KEY for cloud "
                    "speech-to-text, or provide your spoken command text."
                ),
            ),
        )

    extraction = await extract_task_from_text(
        db,
        user_id,
        AIExtractTaskRequest(
            text=transcript,
            language=language if language in ("auto", "en", "hi") else "auto",
            source="voice",
            save_immediately=save_immediately,
        ),
    )
    return VoiceToTaskResponse(transcript=transcript, extraction=extraction)
