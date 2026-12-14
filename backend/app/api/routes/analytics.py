from typing import List

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models import User
from app.schemas.analytics import (
    ActivityItemResponse,
    AnalyticsOverviewResponse,
    WeeklyAnalyticsResponse,
)
from app.services import analytics_service
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview", response_model=AnalyticsOverviewResponse)
def analytics_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return analytics_service.get_analytics_overview(db, current_user.id)


@router.get("/weekly", response_model=WeeklyAnalyticsResponse)
def analytics_weekly(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return analytics_service.get_weekly_analytics(db, current_user.id)


@router.get("/activity", response_model=List[ActivityItemResponse])
def analytics_activity(
    limit: int = Query(30, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return analytics_service.get_activity_history(db, current_user.id, limit=limit)
