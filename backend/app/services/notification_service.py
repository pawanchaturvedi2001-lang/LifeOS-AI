from typing import List

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models import DeviceToken, NotificationItem
from app.schemas.notification import DeviceTokenRequest


def list_notifications(db: Session, user_id: str) -> List[NotificationItem]:
    return (
        db.query(NotificationItem)
        .filter(NotificationItem.user_id == user_id)
        .order_by(NotificationItem.created_at.desc())
        .limit(50)
        .all()
    )


def mark_notification_read(
    db: Session, user_id: str, notification_id: str
) -> NotificationItem:
    item = (
        db.query(NotificationItem)
        .filter(
            NotificationItem.id == notification_id,
            NotificationItem.user_id == user_id,
        )
        .first()
    )
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )
    item.is_read = True
    db.commit()
    db.refresh(item)
    return item


def register_device_token(
    db: Session, user_id: str, payload: DeviceTokenRequest
) -> DeviceToken:
    existing = (
        db.query(DeviceToken)
        .filter(DeviceToken.expo_push_token == payload.expo_push_token)
        .first()
    )
    if existing:
        existing.user_id = user_id
        existing.platform = payload.platform
        db.commit()
        db.refresh(existing)
        return existing

    token = DeviceToken(
        user_id=user_id,
        platform=payload.platform,
        expo_push_token=payload.expo_push_token,
    )
    db.add(token)
    db.commit()
    db.refresh(token)
    return token
