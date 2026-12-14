from datetime import date, datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


TaskStatus = Literal["pending", "in_progress", "completed"]
TaskPriority = Literal["low", "medium", "high", "urgent"]
TaskSource = Literal["manual", "ai_assistant", "voice", "document", "sync"]


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    status: TaskStatus = "pending"
    priority: TaskPriority = "medium"
    category: str = Field("general", max_length=64)
    due_date: Optional[date] = None
    due_time: Optional[str] = Field(None, max_length=16)
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None
    estimated_minutes: int = Field(30, ge=5, le=480)
    source: TaskSource = "manual"
    source_document_id: Optional[str] = None
    client_id: Optional[str] = Field(None, max_length=64)


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[TaskStatus] = None
    priority: Optional[TaskPriority] = None
    category: Optional[str] = Field(None, max_length=64)
    due_date: Optional[date] = None
    due_time: Optional[str] = Field(None, max_length=16)
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None
    estimated_minutes: Optional[int] = Field(None, ge=5, le=480)


class TaskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    description: Optional[str] = None
    status: str
    priority: str
    category: str
    due_date: Optional[date] = None
    due_time: Optional[str] = None
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None
    estimated_minutes: int
    source: str
    source_document_id: Optional[str] = None
    client_id: Optional[str] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class TaskSyncItem(BaseModel):
    client_id: str
    server_id: Optional[str] = None
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    status: TaskStatus = "pending"
    priority: TaskPriority = "medium"
    category: str = "general"
    due_date: Optional[date] = None
    due_time: Optional[str] = None
    estimated_minutes: int = 30
    source: TaskSource = "sync"
    updated_at: Optional[datetime] = None
    deleted: bool = False


class TaskSyncRequest(BaseModel):
    last_synced_at: Optional[datetime] = None
    changes: List[TaskSyncItem] = Field(default_factory=list)


class TaskSyncResponse(BaseModel):
    synced_at: datetime
    tasks: List[TaskResponse]
    applied_client_ids: List[str]
