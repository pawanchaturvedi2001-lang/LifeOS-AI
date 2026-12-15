from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from app.api.routes import (
    ai,
    analytics,
    auth,
    documents,
    health,
    notifications,
    reminders,
    tasks,
)
from app.core.config import get_settings
from app.core.database import Base, engine, get_db
from app.core.logging_config import get_logger, setup_logging
import app.models  # noqa: F401 - register models

settings = get_settings()
setup_logging(settings.DEBUG)
logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings.upload_path.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    if (
        settings.APP_ENV == "production"
        and "change-in-production" in settings.JWT_SECRET_KEY
    ):
        logger.warning(
            "SECURITY WARNING: JWT_SECRET_KEY is using the default placeholder in production!"
        )
    logger.info("LifeOS AI backend started (%s)", settings.APP_ENV)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description=(
        "LifeOS AI unified backend for Web & Mobile — Authentication, AI Personal Assistant, "
        "Voice-to-Action, Smart Document OCR, Daily Planner, Location Reminders, and Analytics."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

settings.upload_path.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(settings.upload_path)), name="uploads")

prefix = settings.API_V1_PREFIX
app.include_router(health.router, prefix=prefix)
app.include_router(auth.router, prefix=prefix)
app.include_router(tasks.router, prefix=prefix)
app.include_router(ai.router, prefix=prefix)
app.include_router(documents.router, prefix=prefix)
app.include_router(reminders.router, prefix=prefix)
app.include_router(analytics.router, prefix=prefix)
app.include_router(notifications.router, prefix=prefix)


@app.get("/", tags=["Root"])
def root():
    return {
        "name": settings.APP_NAME,
        "tagline": "Capture Anything. Understand Everything. Never Miss Anything.",
        "docs": "/docs",
        "health": f"{prefix}/health",
    }


@app.get("/health", tags=["Health"])
def root_health(db: Session = Depends(get_db)):
    return health.health_check(db=db)
