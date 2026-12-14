from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from app.models import ActivityHistory, NotificationItem


def log_activity(
    db: Session,
    *,
    user_id: str,
    action_type: str,
    entity_type: str,
    summary: str,
    entity_id: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
) -> ActivityHistory:
    """Record an entry in the user's activity history."""
    item = ActivityHistory(
        user_id=user_id,
        action_type=action_type,
        entity_type=entity_type,
        entity_id=entity_id,
        summary=summary[:255],
        metadata_json=metadata or {},
    )
    db.add(item)
    return item


def create_notification(
    db: Session,
    *,
    user_id: str,
    title: str,
    body: str,
    category: str = "reminder",
    related_entity_id: Optional[str] = None,
) -> NotificationItem:
    """Persist an in-app notification for the user."""
    notif = NotificationItem(
        user_id=user_id,
        title=title[:255],
        body=body,
        category=category,
        related_entity_id=related_entity_id,
    )
    db.add(notif)
    return notif
