from fastapi import APIRouter

from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.category import router as category_router
from app.api.v1.endpoints.invoice import router as invoice_router
from app.api.v1.endpoints.post import router as post_router
from app.api.v1.endpoints.product import router as product_router
from app.api.v1.endpoints.tag import router as tag_router
from app.api.v1.endpoints.user import router as user_router
from app.rag.router import router as rag_router

routers = APIRouter()
router_list = [
    auth_router,
    invoice_router,
    post_router,
    tag_router,
    user_router,
    category_router,
    product_router,
    rag_router,
]

for router in router_list:
    router.tags = routers.tags.append("v1")
    routers.include_router(router)
