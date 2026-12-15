from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.task import TaskResponse


class ExtractedTaskPayload(BaseModel):
    title: str
    description: Optional[str] = None
    due_date: Optional[str] = None
    due_time: Optional[str] = None
    priority: Literal["low", "medium", "high", "urgent"] = "medium"
    category: str = "general"
    estimated_minutes: int = 30
    reminder_type: Literal["none", "time", "location"] = "none"
    location_name: Optional[str] = None
    language: str = "en"


class AIChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    conversation_id: Optional[str] = None
    language: str = Field("auto", pattern="^(auto|en|hi)$")
    auto_confirm: bool = False


class AIChatResponse(BaseModel):
    conversation_id: str
    message_id: str
    reply: str
    intent: str
    requires_confirmation: bool = False
    clarification_needed: bool = False
    clarification_question: Optional[str] = None
    extracted_task: Optional[ExtractedTaskPayload] = None
    pending_tasks: List[TaskResponse] = Field(default_factory=list)
    created_task: Optional[TaskResponse] = None
    structured_data: Dict[str, Any] = Field(default_factory=dict)


class AIConfirmActionRequest(BaseModel):
    message_id: str
    confirm: bool = True
    overrides: Optional[ExtractedTaskPayload] = None


class AIExtractTaskRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=3000)
    language: str = Field("auto", pattern="^(auto|en|hi)$")
    source: Literal["ai_assistant", "voice"] = "ai_assistant"
    save_immediately: bool = False


class AIExtractTaskResponse(BaseModel):
    intent: str
    language_detected: str
    confidence: float
    clarification_needed: bool = False
    clarification_question: Optional[str] = None
    extracted_task: Optional[ExtractedTaskPayload] = None
    saved_task: Optional[TaskResponse] = None


class VoiceToTaskResponse(BaseModel):
    transcript: str
    extraction: AIExtractTaskResponse


class PlannerBlock(BaseModel):
    task_id: str
    title: str
    priority: str
    due_date: Optional[date] = None
    due_time: Optional[str] = None
    suggested_start: datetime
    suggested_end: datetime
    estimated_minutes: int
    reason: str
    is_overdue: bool = False


class AIPlanDayRequest(BaseModel):
    target_date: Optional[date] = None
    work_start_hour: int = Field(9, ge=5, le=15)
    work_end_hour: int = Field(20, ge=12, le=23)
    include_weekly: bool = True


class AIPlanDayResponse(BaseModel):
    target_date: date
    summary: str
    overdue_tasks: List[TaskResponse]
    suggested_schedule: List[PlannerBlock]
    weekly_overview: Dict[str, List[TaskResponse]] = Field(default_factory=dict)
    requires_user_approval: bool = True


class ApplyPlanBlock(BaseModel):
    task_id: str
    scheduled_start: datetime
    scheduled_end: datetime


class ApplyPlanRequest(BaseModel):
    blocks: List[ApplyPlanBlock]


class ConversationMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    role: str
    content: str
    intent: Optional[str] = None
    structured_data: Optional[Dict[str, Any]] = None
    requires_confirmation: bool
    confirmed: bool
    created_at: datetime


class ConversationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    created_at: datetime
    updated_at: datetime
    messages: List[ConversationMessageOut] = Field(default_factory=list)
