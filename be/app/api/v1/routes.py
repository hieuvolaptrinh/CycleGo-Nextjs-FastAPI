from fastapi import APIRouter
from app.api.v1.endpoints.admin_commerce import router as admin_commerce_router
from app.api.v1.endpoints.admin_brand import router as admin_brand_router
from app.api.v1.endpoints.admin_dashboard import router as admin_dashboard_router
from app.api.v1.endpoints.admin_order import router as admin_order_router
from app.api.v1.endpoints.admin_category import router as admin_category_router
from app.api.v1.endpoints.admin_customer import router as admin_customer_router
from app.api.v1.endpoints.admin_inventory import router as admin_inventory_router
from app.api.v1.endpoints.admin_product import router as admin_product_router
from app.api.v1.endpoints.admin_upload import router as admin_upload_router
from app.api.v1.endpoints.email_auth import router as email_auth_router

from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.oauth import router as oauth_router
from app.api.v1.endpoints.session import router as session_router
from app.api.v1.endpoints.category import router as category_router
from app.api.v1.endpoints.catalog_media import router as catalog_media_router
from app.api.v1.endpoints.cart import router as cart_router
from app.api.v1.endpoints.payment import router as payment_router
from app.api.v1.endpoints.order import router as order_router
from app.api.v1.endpoints.product import router as product_router
from app.api.v1.endpoints.promotion import router as promotion_router
from app.api.v1.endpoints.user import router as user_router
from app.api.v1.endpoints.vip import router as vip_router
from app.api.v1.endpoints.rag import router as rag_router

routers = APIRouter()
router_list = [
    admin_commerce_router,
    admin_brand_router,
    admin_dashboard_router,
    admin_order_router,
    admin_category_router,
    admin_customer_router,
    admin_inventory_router,
    admin_product_router,
    admin_upload_router,
    auth_router,
    email_auth_router,
    oauth_router,
    session_router,
    user_router,
    category_router,
    catalog_media_router,
    cart_router,
    payment_router,
    order_router,
    product_router,
    promotion_router,
    vip_router,
    rag_router,
]

for router in router_list:
    router.tags = routers.tags.append("v1")
    routers.include_router(router)
