from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


ReminderType = Literal["time", "location"]
TriggerOn = Literal["enter", "exit"]


class ReminderCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    task_id: Optional[str] = None
    reminder_type: ReminderType = "time"
    remind_at: Optional[datetime] = None
    location_name: Optional[str] = Field(None, max_length=255)
    latitude: Optional[float] = Field(None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(None, ge=-180.0, le=180.0)
    radius_meters: int = Field(200, ge=50, le=10000)
    trigger_on: TriggerOn = "enter"
    is_active: bool = True


class ReminderUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    remind_at: Optional[datetime] = None
    location_name: Optional[str] = Field(None, max_length=255)
    latitude: Optional[float] = Field(None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(None, ge=-180.0, le=180.0)
    radius_meters: Optional[int] = Field(None, ge=50, le=10000)
    trigger_on: Optional[TriggerOn] = None
    is_active: Optional[bool] = None
    is_triggered: Optional[bool] = None


class ReminderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    task_id: Optional[str] = None
    title: str
    description: Optional[str] = None
    reminder_type: str
    remind_at: Optional[datetime] = None
    location_name: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    radius_meters: int
    trigger_on: str
    is_active: bool
    is_triggered: bool
    triggered_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class LocationCheckRequest(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)


class LocationTriggerMatch(BaseModel):
    reminder: ReminderResponse
    distance_meters: float


class LocationCheckResponse(BaseModel):
    triggered: List[LocationTriggerMatch]
    evaluated_count: int
