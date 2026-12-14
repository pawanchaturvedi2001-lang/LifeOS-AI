from datetime import datetime, timezone
import math
from typing import List

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models import Reminder
from app.schemas.reminder import (
    LocationCheckRequest,
    LocationCheckResponse,
    LocationTriggerMatch,
    ReminderCreate,
    ReminderResponse,
    ReminderUpdate,
)
from app.services.activity_service import create_notification, log_activity


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance in meters between two WGS84 coordinates."""
    earth_radius_m = 6371000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return earth_radius_m * c


def list_reminders(db: Session, user_id: str) -> List[Reminder]:
    return (
        db.query(Reminder)
        .filter(Reminder.user_id == user_id)
        .order_by(Reminder.is_active.desc(), Reminder.created_at.desc())
        .all()
    )


def get_reminder_or_404(db: Session, user_id: str, reminder_id: str) -> Reminder:
    rem = (
        db.query(Reminder)
        .filter(Reminder.id == reminder_id, Reminder.user_id == user_id)
        .first()
    )
    if not rem:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reminder not found.",
        )
    return rem


def create_reminder(
    db: Session, user_id: str, payload: ReminderCreate
) -> Reminder:
    if payload.reminder_type == "location" and (
        payload.latitude is None or payload.longitude is None
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Latitude and longitude are required for location-based reminders.",
        )

    rem = Reminder(
        user_id=user_id,
        task_id=payload.task_id,
        title=payload.title.strip(),
        description=payload.description,
        reminder_type=payload.reminder_type,
        remind_at=payload.remind_at,
        location_name=payload.location_name,
        latitude=payload.latitude,
        longitude=payload.longitude,
        radius_meters=payload.radius_meters,
        trigger_on=payload.trigger_on,
        is_active=payload.is_active,
    )
    db.add(rem)
    db.flush()

    log_activity(
        db,
        user_id=user_id,
        action_type="reminder_created",
        entity_type="reminder",
        entity_id=rem.id,
        summary=f"Created {rem.reminder_type} reminder: {rem.title}",
    )
    db.commit()
    db.refresh(rem)
    return rem


def update_reminder(
    db: Session, user_id: str, reminder_id: str, payload: ReminderUpdate
) -> Reminder:
    rem = get_reminder_or_404(db, user_id, reminder_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        if field == "title" and value is not None:
            value = value.strip()
        setattr(rem, field, value)
    db.commit()
    db.refresh(rem)
    return rem


def delete_reminder(db: Session, user_id: str, reminder_id: str) -> None:
    rem = get_reminder_or_404(db, user_id, reminder_id)
    db.delete(rem)
    db.commit()


def check_location_reminders(
    db: Session, user_id: str, payload: LocationCheckRequest
) -> LocationCheckResponse:
    """Evaluate active location geofences without retaining raw coordinate history."""
    active_location_reminders = (
        db.query(Reminder)
        .filter(
            Reminder.user_id == user_id,
            Reminder.reminder_type == "location",
            Reminder.is_active.is_(True),
            Reminder.is_triggered.is_(False),
        )
        .all()
    )

    triggered: List[LocationTriggerMatch] = []
    now = datetime.now(timezone.utc)

    for rem in active_location_reminders:
        if rem.latitude is None or rem.longitude is None:
            continue
        distance = haversine_meters(
            payload.latitude, payload.longitude, rem.latitude, rem.longitude
        )
        inside = distance <= rem.radius_meters
        should_trigger = (rem.trigger_on == "enter" and inside) or (
            rem.trigger_on == "exit" and not inside
        )
        if should_trigger:
            rem.is_triggered = True
            rem.triggered_at = now
            loc_label = rem.location_name or "configured location"
            create_notification(
                db,
                user_id=user_id,
                title=f"Location Reminder: {rem.title}",
                body=f"Triggered near {loc_label} ({round(distance)}m away).",
                category="location",
                related_entity_id=rem.id,
            )
            log_activity(
                db,
                user_id=user_id,
                action_type="location_reminder_triggered",
                entity_type="reminder",
                entity_id=rem.id,
                summary=f"Triggered location reminder '{rem.title}' near {loc_label}",
            )
            triggered.append(
                LocationTriggerMatch(
                    reminder=ReminderResponse.model_validate(rem),
                    distance_meters=round(distance, 2),
                )
            )

    if triggered:
        db.commit()

    return LocationCheckResponse(
        triggered=triggered,
        evaluated_count=len(active_location_reminders),
    )
