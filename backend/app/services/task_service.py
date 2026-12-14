from datetime import date, datetime, timezone
from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models import Task
from app.schemas.task import TaskCreate, TaskSyncRequest, TaskSyncResponse, TaskUpdate
from app.services.activity_service import log_activity


def list_tasks(
    db: Session,
    user_id: str,
    *,
    status_filter: Optional[str] = None,
    priority_filter: Optional[str] = None,
    search: Optional[str] = None,
    due_date_filter: Optional[date] = None,
) -> List[Task]:
    query = db.query(Task).filter(Task.user_id == user_id)
    if status_filter:
        query = query.filter(Task.status == status_filter)
    if priority_filter:
        query = query.filter(Task.priority == priority_filter)
    if due_date_filter:
        query = query.filter(Task.due_date == due_date_filter)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(Task.title.ilike(pattern), Task.description.ilike(pattern))
        )
    return query.order_by(Task.due_date.asc().nulls_last(), Task.created_at.desc()).all()


def get_task_or_404(db: Session, user_id: str, task_id: str) -> Task:
    task = db.query(Task).filter(Task.id == task_id, Task.user_id == user_id).first()
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found.",
        )
    return task


def create_task(db: Session, user_id: str, payload: TaskCreate) -> Task:
    completed_at = (
        datetime.now(timezone.utc) if payload.status == "completed" else None
    )
    task = Task(
        user_id=user_id,
        title=payload.title.strip(),
        description=payload.description,
        status=payload.status,
        priority=payload.priority,
        category=payload.category,
        due_date=payload.due_date,
        due_time=payload.due_time,
        scheduled_start=payload.scheduled_start,
        scheduled_end=payload.scheduled_end,
        estimated_minutes=payload.estimated_minutes,
        source=payload.source,
        source_document_id=payload.source_document_id,
        client_id=payload.client_id,
        completed_at=completed_at,
    )
    db.add(task)
    db.flush()

    log_activity(
        db,
        user_id=user_id,
        action_type="task_created",
        entity_type="task",
        entity_id=task.id,
        summary=f"Created task: {task.title}",
        metadata={"priority": task.priority, "source": task.source},
    )
    db.commit()
    db.refresh(task)
    return task


def update_task(db: Session, user_id: str, task_id: str, payload: TaskUpdate) -> Task:
    task = get_task_or_404(db, user_id, task_id)
    prev_status = task.status

    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        if field == "title" and value is not None:
            value = value.strip()
        setattr(task, field, value)

    if task.status == "completed" and prev_status != "completed":
        task.completed_at = datetime.now(timezone.utc)
        log_activity(
            db,
            user_id=user_id,
            action_type="task_completed",
            entity_type="task",
            entity_id=task.id,
            summary=f"Completed task: {task.title}",
        )
    elif task.status != "completed" and prev_status == "completed":
        task.completed_at = None
        log_activity(
            db,
            user_id=user_id,
            action_type="task_reopened",
            entity_type="task",
            entity_id=task.id,
            summary=f"Reopened task: {task.title}",
        )
    else:
        log_activity(
            db,
            user_id=user_id,
            action_type="task_updated",
            entity_type="task",
            entity_id=task.id,
            summary=f"Updated task: {task.title}",
        )

    db.commit()
    db.refresh(task)
    return task


def delete_task(db: Session, user_id: str, task_id: str) -> None:
    task = get_task_or_404(db, user_id, task_id)
    title = task.title
    db.delete(task)
    log_activity(
        db,
        user_id=user_id,
        action_type="task_deleted",
        entity_type="task",
        entity_id=task_id,
        summary=f"Deleted task: {title}",
    )
    db.commit()


def sync_tasks(db: Session, user_id: str, payload: TaskSyncRequest) -> TaskSyncResponse:
    """Apply offline-captured client task changes and return authoritative server state."""
    applied_client_ids: List[str] = []

    for item in payload.changes:
        existing: Optional[Task] = None
        if item.server_id:
            existing = (
                db.query(Task)
                .filter(Task.id == item.server_id, Task.user_id == user_id)
                .first()
            )
        if not existing and item.client_id:
            existing = (
                db.query(Task)
                .filter(Task.client_id == item.client_id, Task.user_id == user_id)
                .first()
            )

        if item.deleted:
            if existing:
                db.delete(existing)
            applied_client_ids.append(item.client_id)
            continue

        if existing:
            server_updated = existing.updated_at
            if server_updated and server_updated.tzinfo is None:
                server_updated = server_updated.replace(tzinfo=timezone.utc)
            client_updated = item.updated_at
            if client_updated and client_updated.tzinfo is None:
                client_updated = client_updated.replace(tzinfo=timezone.utc)

            if not client_updated or not server_updated or client_updated >= server_updated:
                existing.title = item.title.strip()
                existing.description = item.description
                existing.status = item.status
                existing.priority = item.priority
                existing.category = item.category
                existing.due_date = item.due_date
                existing.due_time = item.due_time
                existing.estimated_minutes = item.estimated_minutes
                if item.status == "completed" and not existing.completed_at:
                    existing.completed_at = datetime.now(timezone.utc)
        else:
            task = Task(
                user_id=user_id,
                title=item.title.strip(),
                description=item.description,
                status=item.status,
                priority=item.priority,
                category=item.category,
                due_date=item.due_date,
                due_time=item.due_time,
                estimated_minutes=item.estimated_minutes,
                source=item.source or "sync",
                client_id=item.client_id,
                completed_at=datetime.now(timezone.utc)
                if item.status == "completed"
                else None,
            )
            db.add(task)

        applied_client_ids.append(item.client_id)

    db.commit()
    all_tasks = list_tasks(db, user_id)
    return TaskSyncResponse(
        synced_at=datetime.now(timezone.utc),
        tasks=all_tasks,
        applied_client_ids=applied_client_ids,
    )
