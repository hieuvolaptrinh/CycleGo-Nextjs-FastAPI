from fastapi import APIRouter
from app.api.v1.endpoints.email_auth import router as email_auth_router
from app.api.v1.endpoints.session import router as session_router

from app.api.v2.endpoints.auth import router as auth_router

routers = APIRouter()
router_list = [auth_router, email_auth_router, session_router]

for router in router_list:
    router.tags = routers.tags.append("v2")
    routers.include_router(router)
