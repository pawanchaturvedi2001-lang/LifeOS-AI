from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.task import TaskResponse


class SuggestedTaskItem(BaseModel):
    title: str
    description: Optional[str] = None
    due_date: Optional[str] = None
    due_time: Optional[str] = None
    priority: str = "medium"
    category: str = "document"
    estimated_minutes: int = 30
    selected: bool = True


class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    filename: str
    file_type: str
    file_size: int
    storage_url: str
    extracted_text: str
    summary: Optional[str] = None
    suggested_tasks: List[SuggestedTaskItem] = Field(default_factory=list)
    status: str
    created_at: datetime
    updated_at: datetime


class ConfirmDocumentTasksRequest(BaseModel):
    tasks: List[SuggestedTaskItem]


class ConfirmDocumentTasksResponse(BaseModel):
    document_id: str
    created_tasks: List[TaskResponse]
