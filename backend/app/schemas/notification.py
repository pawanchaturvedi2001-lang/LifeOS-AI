from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    body: str
    category: str
    is_read: bool
    related_entity_id: Optional[str] = None
    created_at: datetime


class DeviceTokenRequest(BaseModel):
    expo_push_token: str = Field(..., min_length=10, max_length=255)
    platform: str = Field("android", pattern="^(android|ios|web)$")
