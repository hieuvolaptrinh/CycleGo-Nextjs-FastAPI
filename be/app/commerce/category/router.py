from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends

from app.core.container import Container

from .repository import CategoryRepository
from .schemas import CategoryInfo

router = APIRouter(tags=["catalog"])


@router.get("/categories", response_model=list[CategoryInfo])
@inject
def list_categories(
    repository: Annotated[CategoryRepository, Depends(Provide[Container.category_repository])],
) -> list[CategoryInfo]:
    return repository.list_categories()
