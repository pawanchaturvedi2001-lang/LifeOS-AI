import base64
from datetime import date, timedelta
import io
import json
from pathlib import Path
import re
from typing import Any, Dict, List, Optional
import uuid

from fastapi import HTTPException, UploadFile, status
import httpx
from PIL import Image
from pypdf import PdfReader
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.logging_config import get_logger
from app.models import Document
from app.schemas.document import (
    ConfirmDocumentTasksRequest,
    SuggestedTaskItem,
)
from app.schemas.task import TaskCreate, TaskResponse
from app.services.activity_service import log_activity
from app.services.task_service import create_task

logger = get_logger(__name__)
settings = get_settings()

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".txt", ".md"}


async def _vision_ocr_with_ai(content_bytes: bytes, mime_type: str) -> Optional[str]:
    b64 = base64.b64encode(content_bytes).decode("ascii")

    if settings.AI_PROVIDER.lower() == "gemini" and settings.GEMINI_API_KEY:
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
                                "Extract all readable text verbatim from this document image, "
                                "preserving dates, deadlines, event times, and action items."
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
                return data["candidates"][0]["content"]["parts"][0]["text"]
        except Exception as exc:
            logger.warning("Gemini Vision OCR fallback triggered (%s)", type(exc).__name__)

    if settings.OPENAI_API_KEY:
        url = "https://api.openai.com/v1/chat/completions"
        headers = {"Authorization": f"Bearer {settings.OPENAI_API_KEY}"}
        body = {
            "model": settings.OPENAI_MODEL,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": "Extract all readable text verbatim from this document image.",
                        },
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:{mime_type};base64,{b64}"},
                        },
                    ],
                }
            ],
        }
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(url, headers=headers, json=body)
                resp.raise_for_status()
                data = resp.json()
                return data["choices"][0]["message"]["content"]
        except Exception as exc:
            logger.warning("OpenAI Vision OCR fallback triggered: %s", exc)

    return None


def _extract_tasks_from_document_text(text: str, filename: str) -> Dict[str, Any]:
    lines = [line.strip(" -*\t") for line in text.splitlines() if line.strip()]
    suggestions: List[Dict[str, Any]] = []
    today = date.today()

    action_keywords = (
        "submit",
        "deadline",
        "due",
        "assignment",
        "exam",
        "meeting",
        "review",
        "complete",
        "prepare",
        "pay",
        "register",
        "presentation",
        "project",
        "deliver",
        "schedule",
        "todo",
    )

    for line in lines:
        lower = line.lower()
        has_action = any(kw in lower for kw in action_keywords)
        date_match = re.search(r"\b(\d{4}-\d{2}-\d{2})\b", line)
        time_match = re.search(r"\b(\d{1,2}(?::\d{2})?\s*(?:am|pm)|\d{2}:\d{2})\b", lower)

        if has_action or date_match or time_match:
            due_str = date_match.group(1) if date_match else None
            if not due_str and "tomorrow" in lower:
                due_str = (today + timedelta(days=1)).isoformat()
            elif not due_str and "today" in lower:
                due_str = today.isoformat()

            due_time = None
            if time_match:
                raw_t = time_match.group(1)
                m12 = re.match(r"(\d{1,2})(?::(\d{2}))?\s*(am|pm)", raw_t)
                if m12:
                    h = int(m12.group(1))
                    mins = int(m12.group(2) or 0)
                    if m12.group(3) == "pm" and h != 12:
                        h += 12
                    elif m12.group(3) == "am" and h == 12:
                        h = 0
                    due_time = f"{h:02d}:{mins:02d}"
                else:
                    due_time = raw_t

            priority = (
                "urgent"
                if any(w in lower for w in ("urgent", "asap", "final"))
                else (
                    "high"
                    if any(w in lower for w in ("deadline", "exam", "submit", "due"))
                    else "medium"
                )
            )
            title = line[:110].strip(" .:-")
            if len(title) >= 4:
                suggestions.append(
                    {
                        "title": title[0].upper() + title[1:],
                        "description": f"Extracted from {filename}",
                        "due_date": due_str or (today + timedelta(days=2)).isoformat(),
                        "due_time": due_time,
                        "priority": priority,
                        "category": "document",
                        "estimated_minutes": 45,
                        "selected": True,
                    }
                )
        if len(suggestions) >= 6:
            break

    if not suggestions:
        suggestions.append(
            {
                "title": f"Review scanned document: {filename}",
                "description": (text[:240] or "Inspect uploaded document and follow up."),
                "due_date": (today + timedelta(days=1)).isoformat(),
                "due_time": None,
                "priority": "medium",
                "category": "document",
                "estimated_minutes": 25,
                "selected": True,
            }
        )

    summary = (
        f"Processed {filename}: extracted {len(lines)} line(s) and identified "
        f"{len(suggestions)} actionable item(s)."
    )
    return {"summary": summary, "suggested_tasks": suggestions}


async def process_document_upload(
    db: Session,
    user_id: str,
    file: UploadFile,
    ocr_text_override: Optional[str] = None,
) -> Document:
    original_name = Path(file.filename or "document.txt").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )

    content = await file.read()
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds {settings.MAX_UPLOAD_MB} MB limit.",
        )

    user_dir = settings.upload_path / user_id
    user_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}_{original_name}"
    stored_path = user_dir / stored_name
    stored_path.write_bytes(content)

    extracted_text = (ocr_text_override or "").strip()

    if not extracted_text:
        if ext in (".txt", ".md"):
            extracted_text = content.decode("utf-8", errors="replace").strip()
        elif ext == ".pdf":
            try:
                reader = PdfReader(io.BytesIO(content))
                pages_text = [page.extract_text() or "" for page in reader.pages]
                extracted_text = "\n".join(pages_text).strip()
            except Exception as exc:
                logger.warning("PDF extraction warning for %s: %s", original_name, exc)
                extracted_text = ""
        elif ext in (".png", ".jpg", ".jpeg", ".webp"):
            mime = file.content_type or f"image/{ext.lstrip('.')}"
            ai_text = await _vision_ocr_with_ai(content, mime)
            if ai_text:
                extracted_text = ai_text.strip()
            else:
                try:
                    with Image.open(io.BytesIO(content)) as img:
                        width, height = img.size
                        mode = img.mode
                    extracted_text = (
                        f"Scanned image '{original_name}' ({width}x{height}px, {mode}). "
                        "Configure GEMINI_API_KEY or OPENAI_API_KEY for cloud Vision OCR, "
                        "or review and edit suggested follow-up tasks below."
                    )
                except Exception:
                    extracted_text = f"Uploaded image '{original_name}'."

    if not extracted_text:
        extracted_text = f"Uploaded document '{original_name}' (no embedded text layer detected)."

    parsed = _extract_tasks_from_document_text(extracted_text, original_name)

    doc = Document(
        user_id=user_id,
        filename=original_name,
        file_type=file.content_type or ext.lstrip("."),
        file_size=len(content),
        storage_url=f"/uploads/{user_id}/{stored_name}",
        extracted_text=extracted_text,
        summary=parsed["summary"],
        suggested_tasks=parsed["suggested_tasks"],
        status="processed",
    )
    db.add(doc)
    db.flush()

    log_activity(
        db,
        user_id=user_id,
        action_type="document_scanned",
        entity_type="document",
        entity_id=doc.id,
        summary=f"Scanned document: {doc.filename}",
        metadata={"suggested_count": len(doc.suggested_tasks)},
    )
    db.commit()
    db.refresh(doc)
    return doc


def list_documents(db: Session, user_id: str) -> List[Document]:
    return (
        db.query(Document)
        .filter(Document.user_id == user_id)
        .order_by(Document.created_at.desc())
        .all()
    )


def get_document_or_404(db: Session, user_id: str, doc_id: str) -> Document:
    doc = (
        db.query(Document)
        .filter(Document.id == doc_id, Document.user_id == user_id)
        .first()
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )
    return doc


def confirm_document_tasks(
    db: Session,
    user_id: str,
    doc_id: str,
    payload: ConfirmDocumentTasksRequest,
) -> List[TaskResponse]:
    doc = get_document_or_404(db, user_id, doc_id)
    created: List[TaskResponse] = []

    for item in payload.tasks:
        if not item.selected:
            continue
        due_date_val: Optional[date] = None
        if item.due_date:
            try:
                due_date_val = date.fromisoformat(item.due_date)
            except ValueError:
                due_date_val = None

        priority = (
            item.priority
            if item.priority in ("low", "medium", "high", "urgent")
            else "medium"
        )
        task = create_task(
            db,
            user_id,
            TaskCreate(
                title=item.title,
                description=item.description or f"From document: {doc.filename}",
                priority=priority,  # type: ignore[arg-type]
                category=item.category or "document",
                due_date=due_date_val,
                due_time=item.due_time,
                estimated_minutes=item.estimated_minutes,
                source="document",
                source_document_id=doc.id,
            ),
        )
        created.append(TaskResponse.model_validate(task))

    doc.status = "confirmed"
    db.commit()
    return created


def delete_document(db: Session, user_id: str, doc_id: str) -> None:
    doc = get_document_or_404(db, user_id, doc_id)
    db.delete(doc)
    db.commit()
