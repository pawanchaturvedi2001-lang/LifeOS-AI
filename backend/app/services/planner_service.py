from datetime import date, datetime, timedelta, timezone
from typing import Dict, List

from sqlalchemy.orm import Session

from app.models import Task
from app.schemas.ai import (
    AIPlanDayRequest,
    AIPlanDayResponse,
    ApplyPlanRequest,
    PlannerBlock,
)
from app.schemas.task import TaskResponse
from app.services.activity_service import log_activity

PRIORITY_WEIGHT = {"urgent": 0, "high": 1, "medium": 2, "low": 3}


def generate_day_plan(
    db: Session, user_id: str, payload: AIPlanDayRequest
) -> AIPlanDayResponse:
    """
    Build a practical, priority- and deadline-ordered daily schedule suggestion.
    Never mutates existing user commitments unless the user explicitly applies the plan.
    """
    target = payload.target_date or date.today()
    today = date.today()

    tasks = (
        db.query(Task)
        .filter(Task.user_id == user_id, Task.status != "completed")
        .all()
    )

    overdue_tasks = [t for t in tasks if t.due_date and t.due_date < today]

    def sort_key(t: Task):
        is_overdue = 0 if (t.due_date and t.due_date < today) else 1
        is_due_target = 0 if (t.due_date and t.due_date <= target) else 1
        p_weight = PRIORITY_WEIGHT.get(t.priority, 2)
        due_ord = t.due_date or date.max
        return (is_overdue, is_due_target, p_weight, due_ord, t.created_at)

    ranked_tasks = sorted(tasks, key=sort_key)

    cursor = datetime(
        target.year, target.month, target.day, payload.work_start_hour, 0, tzinfo=timezone.utc
    )
    end_limit = datetime(
        target.year, target.month, target.day, payload.work_end_hour, 0, tzinfo=timezone.utc
    )

    suggested_schedule: List[PlannerBlock] = []
    for task in ranked_tasks:
        duration = max(15, min(task.estimated_minutes or 30, 180))

        # Respect existing user due_time commitments if present on target date
        if task.due_date == target and task.due_time and ":" in task.due_time:
            try:
                h_str, m_str = task.due_time.split(":")
                fixed_start = datetime(
                    target.year,
                    target.month,
                    target.day,
                    int(h_str),
                    int(m_str),
                    tzinfo=timezone.utc,
                )
                fixed_end = fixed_start + timedelta(minutes=duration)
                suggested_schedule.append(
                    PlannerBlock(
                        task_id=task.id,
                        title=task.title,
                        priority=task.priority,
                        due_date=task.due_date,
                        due_time=task.due_time,
                        suggested_start=fixed_start,
                        suggested_end=fixed_end,
                        estimated_minutes=duration,
                        reason="Anchored to your scheduled time commitment",
                        is_overdue=bool(task.due_date and task.due_date < today),
                    )
                )
                continue
            except ValueError:
                pass

        if cursor + timedelta(minutes=duration) > end_limit:
            continue

        block_end = cursor + timedelta(minutes=duration)
        is_overdue = bool(task.due_date and task.due_date < today)
        if is_overdue:
            reason = f"Overdue since {task.due_date.isoformat()} — prioritized first"
        elif task.due_date == target:
            reason = f"Due today ({task.priority} priority)"
        else:
            reason = f"High-impact {task.priority} priority block"

        suggested_schedule.append(
            PlannerBlock(
                task_id=task.id,
                title=task.title,
                priority=task.priority,
                due_date=task.due_date,
                due_time=task.due_time,
                suggested_start=cursor,
                suggested_end=block_end,
                estimated_minutes=duration,
                reason=reason,
                is_overdue=is_overdue,
            )
        )
        # Leave a 10-minute buffer between focused blocks
        cursor = block_end + timedelta(minutes=10)

    suggested_schedule.sort(key=lambda b: b.suggested_start)

    weekly_overview: Dict[str, List[TaskResponse]] = {}
    if payload.include_weekly:
        for offset in range(7):
            day_dt = target + timedelta(days=offset)
            day_key = day_dt.isoformat()
            day_items = [
                TaskResponse.model_validate(t)
                for t in ranked_tasks
                if t.due_date == day_dt or (offset == 0 and t.due_date is None)
            ]
            weekly_overview[day_key] = day_items[:6]

    summary = (
        f"Planned {len(suggested_schedule)} focus blocks for {target.isoformat()}. "
        f"Detected {len(overdue_tasks)} overdue task(s). Review and apply when ready."
    )

    return AIPlanDayResponse(
        target_date=target,
        summary=summary,
        overdue_tasks=[TaskResponse.model_validate(t) for t in overdue_tasks],
        suggested_schedule=suggested_schedule,
        weekly_overview=weekly_overview,
        requires_user_approval=True,
    )


def apply_day_plan(
    db: Session, user_id: str, payload: ApplyPlanRequest
) -> List[TaskResponse]:
    """Persist user-approved schedule blocks onto their tasks."""
    updated: List[TaskResponse] = []
    for block in payload.blocks:
        task = (
            db.query(Task)
            .filter(Task.id == block.task_id, Task.user_id == user_id)
            .first()
        )
        if not task:
            continue
        task.scheduled_start = block.scheduled_start
        task.scheduled_end = block.scheduled_end
        if not task.due_date:
            task.due_date = block.scheduled_start.date()
        updated.append(TaskResponse.model_validate(task))

    if updated:
        log_activity(
            db,
            user_id=user_id,
            action_type="plan_applied",
            entity_type="planner",
            summary=f"Approved AI schedule for {len(updated)} task(s)",
        )
        db.commit()

    return updated
