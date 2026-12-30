from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path

from app.core.container import Container
from app.core.dependencies import get_admin_user
from app.model.user import User

from app.schema.rag_schema import ChatRequest, ChatResponse, ChunkInfo, DocumentInfo, IngestRequest, SyncResult
from app.services.rag_service import RagService

router = APIRouter(tags=["rag"])
ADMIN_URL = "/admin/rag/documents"
DocumentId = Annotated[int, Path(gt=0)]
Admin = Annotated[User, Depends(get_admin_user)]
Service = Annotated[RagService, Depends(Provide[Container.rag_service])]


@router.post(ADMIN_URL, status_code=201)
@inject
def ingest(request: IngestRequest, admin: Admin, service: Service) -> DocumentInfo:
    return service.ingest(request, admin.id)


@router.post("/admin/rag/sync")
@inject
def sync_catalog(admin: Admin, service: Service) -> SyncResult:
    return service.sync_catalog(admin.id)


@router.get(ADMIN_URL)
@inject
def documents(admin: Admin, service: Service) -> list[DocumentInfo]:
    return service.documents()


@router.delete(ADMIN_URL + "/{document_id}")
@inject
def delete_document(document_id: DocumentId, admin: Admin, service: Service) -> dict[str, int | bool]:
    return service.delete(document_id, admin.id)


@router.get(ADMIN_URL + "/{document_id}/chunks")
@inject
def chunks(document_id: DocumentId, admin: Admin, service: Service) -> list[ChunkInfo]:
    return service.chunks(document_id)


@router.post("/rag/chat")
@inject
def chat(request: ChatRequest, service: Service) -> ChatResponse:
    return service.chat(request.question)
