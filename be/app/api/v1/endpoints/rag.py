from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path, Query, Request

from app.core.container import Container
from app.core.dependencies import get_admin_user, get_current_user
from app.core.security import JWTBearer
from app.services.user_service import UserService
from app.clients.workers_ai import CHAT_MODELS
from app.model.user import User

from app.schema.rag_schema import ChatRequest, ChatResponse, ChunkInfo, DocumentInfo, IngestRequest, SyncResult
from app.schema.rag_schema import AdminChatRequest, AISettings, PublicChatResponse, SettingsPatch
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


@inject
async def optional_user(request: Request, users: Annotated[UserService, Depends(Provide[Container.user_service])]):
    if "authorization" in request.headers:
        token = await JWTBearer()(request)
        return get_current_user(token=token, service=users)
    return None


@router.post("/rag/chat", response_model=PublicChatResponse)
@inject
def chat(request: ChatRequest, service: Service, user: Annotated[User | None, Depends(optional_user)]) -> ChatResponse:
    return service.chat(request.question, history=request.history, user_id=user.id if user else None)


@router.post("/admin/ai/chat")
@router.post("/admin/rag/playground")
@inject
def admin_chat(request: AdminChatRequest, admin: Admin, service: Service) -> ChatResponse:
    return service.chat(request.question, history=request.history, user_id=admin.id, admin=True, model=request.model)


@router.get("/admin/ai/models")
def models(admin: Admin) -> dict[str, list[str]]:
    return {"models": list(CHAT_MODELS)}


@router.get("/admin/ai/settings")
@inject
def settings(admin: Admin, service: Service) -> AISettings:
    return service.settings()


@router.patch("/admin/ai/settings")
@inject
def update_settings(request: SettingsPatch, admin: Admin, service: Service) -> AISettings:
    return service.settings(request)


@router.get("/admin/ai/usage")
@inject
def usage(admin: Admin, service: Service):
    return service.usage()


@router.post("/admin/ai/test")
@inject
def test_provider(admin: Admin, service: Service):
    return service.test_provider()


@router.get(ADMIN_URL + "/{document_id}")
@inject
def original_document(document_id: DocumentId, admin: Admin, service: Service):
    return service.original(document_id)


@router.put(ADMIN_URL + "/{document_id}")
@inject
def update_document(document_id: DocumentId, request: IngestRequest, admin: Admin, service: Service) -> DocumentInfo:
    return service.ingest(request, admin.id, document_id)


@router.get("/admin/rag/reindex/estimate")
@inject
def estimate_rebuild(admin: Admin, service: Service):
    return service.estimate_rebuild()


@router.post("/admin/rag/reindex")
@inject
def rebuild(admin: Admin, service: Service, limit: Annotated[int, Query(ge=1, le=100)] = 10):
    return service.rebuild(limit)


@router.post("/admin/rag/reindex/switch")
@inject
def activate(admin: Admin, service: Service):
    return service.activate()


@router.post("/admin/rag/reindex/rollback")
@inject
def rollback(admin: Admin, service: Service):
    return service.activate(rollback=True)


@router.get("/admin/rag/history")
@inject
def history(admin: Admin, service: Service):
    return service.history()


@router.post("/admin/rag/search")
@inject
def search(request: ChatRequest, admin: Admin, service: Service):
    return service.search_preview(request.question)
