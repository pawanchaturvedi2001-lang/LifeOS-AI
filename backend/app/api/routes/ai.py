from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models import User
from app.schemas.ai import (
    AIChatRequest,
    AIChatResponse,
    AIConfirmActionRequest,
    AIExtractTaskRequest,
    AIExtractTaskResponse,
    AIPlanDayRequest,
    AIPlanDayResponse,
    ApplyPlanRequest,
    ConversationOut,
    VoiceToTaskResponse,
)
from app.schemas.task import TaskResponse
from app.services import ai_service, planner_service
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/ai", tags=["AI Assistant & Planner"])


@router.post("/chat", response_model=AIChatResponse)
async def ai_chat(
    payload: AIChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await ai_service.handle_ai_chat(db, current_user.id, payload)


@router.post("/confirm", response_model=AIChatResponse)
def ai_confirm(
    payload: AIConfirmActionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ai_service.confirm_ai_action(db, current_user.id, payload)


@router.post("/extract-task", response_model=AIExtractTaskResponse)
async def extract_task(
    payload: AIExtractTaskRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await ai_service.extract_task_from_text(db, current_user.id, payload)


@router.post("/voice-to-task", response_model=VoiceToTaskResponse)
async def voice_to_task(
    audio: Optional[UploadFile] = File(None),
    transcript_hint: Optional[str] = Form(None),
    language: str = Form("auto"),
    save_immediately: bool = Form(False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await ai_service.process_voice_audio(
        db,
        current_user.id,
        audio=audio,
        transcript_hint=transcript_hint,
        language=language,
        save_immediately=save_immediately,
    )


@router.post("/plan-day", response_model=AIPlanDayResponse)
def plan_day(
    payload: AIPlanDayRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return planner_service.generate_day_plan(db, current_user.id, payload)


@router.post("/apply-plan", response_model=List[TaskResponse])
def apply_plan(
    payload: ApplyPlanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return planner_service.apply_day_plan(db, current_user.id, payload)


@router.get("/conversations", response_model=List[ConversationOut])
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ai_service.get_user_conversations(db, current_user.id)
