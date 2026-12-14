from datetime import date, timedelta
from typing import Dict, List

from sqlalchemy.orm import Session

from app.models import ActivityHistory, Document, Reminder, Task
from app.schemas.analytics import (
    AnalyticsOverviewResponse,
    DailyProductivityPoint,
    WeeklyAnalyticsResponse,
)


def get_analytics_overview(db: Session, user_id: str) -> AnalyticsOverviewResponse:
    tasks = db.query(Task).filter(Task.user_id == user_id).all()
    today = date.today()

    total_tasks = len(tasks)
    completed_tasks = sum(1 for t in tasks if t.status == "completed")
    in_progress_tasks = sum(1 for t in tasks if t.status == "in_progress")
    pending_tasks = sum(1 for t in tasks if t.status == "pending")
    overdue_tasks = sum(
        1
        for t in tasks
        if t.status != "completed" and t.due_date is not None and t.due_date < today
    )

    completion_percentage = (
        round((completed_tasks / total_tasks) * 100.0, 1) if total_tasks > 0 else 0.0
    )

    priority_breakdown: Dict[str, int] = {
        "urgent": 0,
        "high": 0,
        "medium": 0,
        "low": 0,
    }
    for t in tasks:
        if t.priority in priority_breakdown:
            priority_breakdown[t.priority] += 1

    completed_dates = {
        t.completed_at.date() for t in tasks if t.completed_at is not None
    }
    streak_days = 0
    cursor = today
    while cursor in completed_dates:
        streak_days += 1
        cursor -= timedelta(days=1)

    docs_count = db.query(Document).filter(Document.user_id == user_id).count()
    active_loc_reminders = (
        db.query(Reminder)
        .filter(
            Reminder.user_id == user_id,
            Reminder.reminder_type == "location",
            Reminder.is_active.is_(True),
        )
        .count()
    )

    return AnalyticsOverviewResponse(
        total_tasks=total_tasks,
        completed_tasks=completed_tasks,
        pending_tasks=pending_tasks,
        in_progress_tasks=in_progress_tasks,
        overdue_tasks=overdue_tasks,
        completion_percentage=completion_percentage,
        documents_scanned=docs_count,
        active_location_reminders=active_loc_reminders,
        streak_days=streak_days,
        priority_breakdown=priority_breakdown,
    )


def get_weekly_analytics(db: Session, user_id: str) -> WeeklyAnalyticsResponse:
    today = date.today()
    week_start = today - timedelta(days=6)
    tasks = db.query(Task).filter(Task.user_id == user_id).all()

    days: List[DailyProductivityPoint] = []
    total_completed = 0
    total_created = 0

    for offset in range(7):
        d = week_start + timedelta(days=offset)
        completed_on_day = sum(
            1
            for t in tasks
            if t.completed_at is not None and t.completed_at.date() == d
        )
        created_on_day = sum(
            1 for t in tasks if t.created_at is not None and t.created_at.date() == d
        )
        total_completed += completed_on_day
        total_created += created_on_day

        score = min(100, completed_on_day * 25 + (15 if created_on_day > 0 else 0))
        days.append(
            DailyProductivityPoint(
                date=d,
                day_label=d.strftime("%a"),
                completed=completed_on_day,
                created=created_on_day,
                productivity_score=score,
            )
        )

    rate = (
        round((total_completed / total_created) * 100.0, 1)
        if total_created > 0
        else (100.0 if total_completed > 0 else 0.0)
    )

    return WeeklyAnalyticsResponse(
        week_start=week_start,
        week_end=today,
        days=days,
        total_completed_this_week=total_completed,
        total_created_this_week=total_created,
        weekly_completion_rate=rate,
    )


def get_activity_history(
    db: Session, user_id: str, limit: int = 30
) -> List[ActivityHistory]:
    return (
        db.query(ActivityHistory)
        .filter(ActivityHistory.user_id == user_id)
        .order_by(ActivityHistory.created_at.desc())
        .limit(limit)
        .all()
    )
