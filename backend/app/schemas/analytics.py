from datetime import date, datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict


class AnalyticsOverviewResponse(BaseModel):
    total_tasks: int
    completed_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    overdue_tasks: int
    completion_percentage: float
    documents_scanned: int
    active_location_reminders: int
    streak_days: int
    priority_breakdown: Dict[str, int]


class DailyProductivityPoint(BaseModel):
    date: date
    day_label: str
    completed: int
    created: int
    productivity_score: int


class WeeklyAnalyticsResponse(BaseModel):
    week_start: date
    week_end: date
    days: List[DailyProductivityPoint]
    total_completed_this_week: int
    total_created_this_week: int
    weekly_completion_rate: float


class ActivityItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    action_type: str
    entity_type: str
    entity_id: Optional[str] = None
    summary: str
    metadata_json: Dict[str, Any]
    created_at: datetime
