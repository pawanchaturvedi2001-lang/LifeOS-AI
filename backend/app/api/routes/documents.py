from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models import User
from app.schemas.auth import MessageResponse
from app.schemas.document import (
    ConfirmDocumentTasksRequest,
    ConfirmDocumentTasksResponse,
    DocumentResponse,
)
from app.services import document_service
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/documents", tags=["Documents & OCR"])


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    ocr_text_override: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await document_service.process_document_upload(
        db, current_user.id, file, ocr_text_override=ocr_text_override
    )


@router.get("", response_model=List[DocumentResponse])
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return document_service.list_documents(db, current_user.id)


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return document_service.get_document_or_404(db, current_user.id, document_id)


@router.post("/{document_id}/confirm-tasks", response_model=ConfirmDocumentTasksResponse)
def confirm_tasks(
    document_id: str,
    payload: ConfirmDocumentTasksRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    created = document_service.confirm_document_tasks(
        db, current_user.id, document_id, payload
    )
    return ConfirmDocumentTasksResponse(document_id=document_id, created_tasks=created)


@router.delete("/{document_id}", response_model=MessageResponse)
def delete_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    document_service.delete_document(db, current_user.id, document_id)
    return MessageResponse(message="Document deleted successfully.")
