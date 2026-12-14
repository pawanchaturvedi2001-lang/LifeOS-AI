from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models import User
from app.schemas.auth import MessageResponse
from app.schemas.reminder import (
    LocationCheckRequest,
    LocationCheckResponse,
    ReminderCreate,
    ReminderResponse,
    ReminderUpdate,
)
from app.services import reminder_service
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/reminders", tags=["Reminders & Geofencing"])


@router.get("", response_model=List[ReminderResponse])
def list_reminders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return reminder_service.list_reminders(db, current_user.id)


@router.post("", response_model=ReminderResponse, status_code=status.HTTP_201_CREATED)
def create_reminder(
    payload: ReminderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return reminder_service.create_reminder(db, current_user.id, payload)


@router.put("/{reminder_id}", response_model=ReminderResponse)
def update_reminder(
    reminder_id: str,
    payload: ReminderUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return reminder_service.update_reminder(db, current_user.id, reminder_id, payload)


@router.delete("/{reminder_id}", response_model=MessageResponse)
def delete_reminder(
    reminder_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reminder_service.delete_reminder(db, current_user.id, reminder_id)
    return MessageResponse(message="Reminder deleted successfully.")


@router.post("/check-location", response_model=LocationCheckResponse)
def check_location(
    payload: LocationCheckRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return reminder_service.check_location_reminders(db, current_user.id, payload)
