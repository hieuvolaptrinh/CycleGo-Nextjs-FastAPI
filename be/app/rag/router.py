from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path

from app.core.container import Container

from .schemas import ChatRequest, ChatResponse, ChunkInfo, DocumentInfo, IngestRequest
from .service import RagService

router = APIRouter(prefix="/rag", tags=["rag"])
Service = Annotated[RagService, Depends(Provide[Container.rag_service])]


@router.post("/ingest", status_code=201)
@inject
def ingest(request: IngestRequest, service: Service) -> DocumentInfo:
    return service.ingest(request)


@router.get("/documents")
@inject
def documents(service: Service) -> list[DocumentInfo]:
    return service.documents()


@router.get("/documents/{document_id}/chunks")
@inject
def chunks(document_id: Annotated[int, Path(gt=0)], service: Service) -> list[ChunkInfo]:
    return service.chunks(document_id)


@router.post("/chat")
@inject
def chat(request: ChatRequest, service: Service) -> ChatResponse:
    return service.chat(request.question)
