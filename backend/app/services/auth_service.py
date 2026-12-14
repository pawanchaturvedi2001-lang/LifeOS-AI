from datetime import datetime, timedelta, timezone
from typing import Tuple

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    create_access_token,
    decode_access_token,
    generate_reset_token,
    hash_password,
    verify_password,
)
from app.models import RevokedToken, User
from app.schemas.auth import (
    UserLoginRequest,
    UserProfileUpdate,
    UserRegisterRequest,
)
from app.services.activity_service import create_notification, log_activity

bearer_scheme = HTTPBearer(auto_error=False)


def register_user(db: Session, payload: UserRegisterRequest) -> Tuple[User, str]:
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        timezone_name=payload.timezone_name,
        preferred_language=payload.preferred_language,
    )
    db.add(user)
    db.flush()

    log_activity(
        db,
        user_id=user.id,
        action_type="user_registered",
        entity_type="user",
        entity_id=user.id,
        summary=f"Created LifeOS AI account for {user.full_name}",
    )
    create_notification(
        db,
        user_id=user.id,
        title="Welcome to LifeOS AI",
        body="Capture anything with voice, documents, or AI chat—your tasks sync across web and mobile.",
        category="system",
    )
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=user.id, extra_claims={"email": user.email})
    return user, token


def authenticate_user(db: Session, payload: UserLoginRequest) -> Tuple[User, str]:
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )

    token = create_access_token(subject=user.id, extra_claims={"email": user.email})
    return user, token


def revoke_token(db: Session, token: str) -> None:
    try:
        decoded = decode_access_token(token)
        jti = decoded.get("jti")
        if jti:
            existing = db.query(RevokedToken).filter(RevokedToken.jti == jti).first()
            if not existing:
                db.add(RevokedToken(jti=jti))
                db.commit()
    except jwt.PyJWTError:
        pass


def request_password_reset(db: Session, email: str) -> str:
    user = db.query(User).filter(User.email == email.lower()).first()
    token = generate_reset_token()
    if user:
        user.reset_token = token
        user.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(minutes=30)
        db.commit()
    return token


def reset_password(db: Session, token: str, new_password: str) -> None:
    user = db.query(User).filter(User.reset_token == token).first()
    if not user or not user.reset_token_expires_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token.",
        )
    expires_at = user.reset_token_expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password reset token has expired.",
        )
    user.hashed_password = hash_password(new_password)
    user.reset_token = None
    user.reset_token_expires_at = None
    db.commit()


def update_user_profile(db: Session, user: User, payload: UserProfileUpdate) -> User:
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.avatar_url is not None:
        user.avatar_url = payload.avatar_url
    if payload.timezone_name is not None:
        user.timezone_name = payload.timezone_name
    if payload.preferred_language is not None:
        user.preferred_language = payload.preferred_language
    if payload.notification_preferences is not None:
        merged = dict(user.notification_preferences or {})
        merged.update(payload.notification_preferences)
        user.notification_preferences = merged
    db.commit()
    db.refresh(user)
    return user


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials required.",
        )
    token = credentials.credentials
    try:
        payload = decode_access_token(token)
        user_id = payload.get("sub")
        jti = payload.get("jti")
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc

    if jti and db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been logged out.",
        )

    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive.",
        )
    return user
