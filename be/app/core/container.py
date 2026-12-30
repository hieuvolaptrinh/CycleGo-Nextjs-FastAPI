from dependency_injector import containers, providers

from app.core.config import configs
from app.core.database import Database
from app.repository.rag_repository import RagRepository
from app.clients.workers_ai import WorkersAI
from app.repository.ai_commerce_repository import AICommerceRepository
from app.services.rag_service import PublicEmbeddingCache, RagService
from app.repository.category_repository import CategoryRepository
from app.repository.admin_brand_repository import AdminBrandRepository
from app.repository.admin_category_repository import AdminCategoryRepository
from app.repository.admin_customer_repository import AdminCustomerRepository
from app.repository.admin_dashboard_repository import AdminDashboardRepository
from app.repository.admin_inventory_repository import AdminInventoryRepository
from app.repository.admin_order_repository import AdminOrderRepository
from app.repository.admin_product_repository import AdminProductRepository
from app.services.admin_brand_service import AdminBrandService
from app.services.admin_category_service import AdminCategoryService
from app.services.admin_customer_service import AdminCustomerService
from app.services.admin_commerce_service import AdminCommerceService
from app.services.admin_dashboard_service import AdminDashboardService
from app.services.admin_inventory_service import AdminInventoryService
from app.services.admin_order_service import AdminOrderService
from app.services.admin_product_service import AdminProductService
from app.repository.cart_repository import CartRepository
from app.repository.order_repository import OrderRepository
from app.repository.payment_repository import PaymentRepository
from app.repository.product_repository import ProductRepository
from app.repository.promotion_repository import PromotionRepository
from app.repository.vip_repository import VipRepository
from app.repository.user_repository import UserRepository
from app.repository.address_repository import AddressRepository
from app.services.profile_service import ProfileService
from app.services.auth_service import AuthService
from app.services.email_code_service import EmailCodeService
from app.services.mail_service import MailService
from app.services.order_email_service import OrderEmailService
from app.repository.email_code_repository import EmailCodeRepository
from app.services.oauth_service import OAuthService
from app.repository.oauth_repository import OAuthRepository
from app.services.catalog_service import CatalogService
from app.services.cart_quote_service import CartQuoteService
from app.services.cart_service import CartService
from app.services.order_service import (
    CheckoutOrderService,
    OrderReadService,
    OrderSnapshotService,
    OrderStatusService,
)
from app.services.payment_service import PaymentService
from app.services.promotion_service import PromotionService
from app.services.vip_service import VipService
from app.services.storage_service import StorageService
from app.services.user_service import UserService


class Container(containers.DeclarativeContainer):
    wiring_config = containers.WiringConfiguration(
        modules=[
            "app.api.v1.endpoints.rag",
            "app.api.v1.endpoints.auth",
            "app.api.v1.endpoints.email_auth",
            "app.api.v1.endpoints.oauth",
            "app.api.v1.endpoints.session",
            "app.api.v1.endpoints.category",
            "app.api.v1.endpoints.admin_brand",
            "app.api.v1.endpoints.admin_category",
            "app.api.v1.endpoints.admin_customer",
            "app.api.v1.endpoints.admin_commerce",
            "app.api.v1.endpoints.admin_dashboard",
            "app.api.v1.endpoints.admin_inventory",
            "app.api.v1.endpoints.admin_order",
            "app.api.v1.endpoints.admin_product",
            "app.api.v1.endpoints.admin_upload",
            "app.api.v1.endpoints.cart",
            "app.api.v1.endpoints.payment",
            "app.api.v1.endpoints.order",
            "app.api.v1.endpoints.product",
            "app.api.v1.endpoints.promotion",
            "app.api.v1.endpoints.user",
            "app.api.v1.endpoints.vip",
            "app.api.v2.endpoints.auth",
            "app.core.dependencies",
        ]
    )

    db = providers.Singleton(Database, db_url=configs.DATABASE_URI)
    admin_brand_repository = providers.Factory(AdminBrandRepository)
    admin_brand_service = providers.Factory(
        AdminBrandService,
        repository=admin_brand_repository,
        session_factory=db.provided.session,
    )
    admin_category_repository = providers.Factory(AdminCategoryRepository)
    admin_category_service = providers.Factory(
        AdminCategoryService,
        repository=admin_category_repository,
        session_factory=db.provided.session,
    )
    admin_customer_repository = providers.Factory(AdminCustomerRepository)
    admin_customer_service = providers.Factory(
        AdminCustomerService,
        repository=admin_customer_repository,
        session_factory=db.provided.session,
    )
    admin_commerce_service = providers.Factory(AdminCommerceService, session_factory=db.provided.session)
    admin_dashboard_repository = providers.Factory(AdminDashboardRepository)
    admin_dashboard_service = providers.Factory(
        AdminDashboardService,
        repository=admin_dashboard_repository,
        session_factory=db.provided.session,
    )
    admin_inventory_repository = providers.Factory(AdminInventoryRepository)
    admin_inventory_service = providers.Factory(
        AdminInventoryService,
        repository=admin_inventory_repository,
        session_factory=db.provided.session,
    )
    admin_order_repository = providers.Factory(AdminOrderRepository)
    admin_order_service = providers.Factory(
        AdminOrderService,
        repository=admin_order_repository,
        session_factory=db.provided.session,
    )
    admin_product_repository = providers.Factory(AdminProductRepository)
    admin_product_service = providers.Factory(
        AdminProductService,
        repository=admin_product_repository,
        session_factory=db.provided.session,
    )
    rag_repository = providers.Factory(RagRepository, session_factory=db.provided.session)
    workers_ai = providers.Singleton(WorkersAI)
    embedding_cache = providers.Singleton(PublicEmbeddingCache)
    ai_commerce = providers.Factory(AICommerceRepository, session_factory=db.provided.session)
    category_repository = providers.Factory(CategoryRepository, session_factory=db.provided.session)
    order_repository = providers.Factory(OrderRepository, session_factory=db.provided.session)
    payment_repository = providers.Factory(PaymentRepository)
    payment_service = providers.Factory(
        PaymentService, repository=payment_repository, session_factory=db.provided.session
    )
    product_repository = providers.Factory(ProductRepository, session_factory=db.provided.session)
    cart_repository = providers.Factory(CartRepository)
    cart_service = providers.Factory(
        CartService,
        repository=cart_repository,
        session_factory=db.provided.session,
    )
    cart_quote_service = providers.Factory(
        CartQuoteService,
        repository=cart_repository,
        session_factory=db.provided.session,
    )
    catalog_service = providers.Factory(
        CatalogService,
        category_repository=category_repository,
        product_repository=product_repository,
    )
    order_snapshot_service = providers.Factory(
        OrderSnapshotService, repository=order_repository
    )
    checkout_order_service = providers.Factory(
        CheckoutOrderService,
        snapshot_service=order_snapshot_service,
        session_factory=db.provided.session,
    )
    order_status_service = providers.Factory(
        OrderStatusService, repository=order_repository
    )
    order_read_service = providers.Factory(
        OrderReadService, repository=order_repository
    )

    promotion_repository = providers.Factory(
        PromotionRepository, session_factory=db.provided.session
    )
    promotion_service = providers.Factory(
        PromotionService, repository=promotion_repository
    )
    vip_repository = providers.Factory(VipRepository, session_factory=db.provided.session)
    vip_service = providers.Factory(VipService, repository=vip_repository)

    rag_service = providers.Factory(RagService, repository=rag_repository, provider=workers_ai,
                                    commerce=ai_commerce, vip_service=vip_service, cache=embedding_cache)

    user_repository = providers.Factory(
        UserRepository, session_factory=db.provided.session
    )

    storage_service = providers.Singleton(
        StorageService,
        endpoint=configs.MINIO_ENDPOINT,
        access_key=configs.MINIO_ACCESS_KEY,
        secret_key=configs.MINIO_SECRET_KEY,
        bucket=configs.MINIO_BUCKET,
        public_url=configs.MINIO_PUBLIC_URL,
        secure=configs.MINIO_SECURE,
    )

    mail_service = providers.Singleton(MailService)
    order_email_service = providers.Factory(OrderEmailService, repository=order_repository, mail=mail_service)
    email_code_repository = providers.Factory(EmailCodeRepository, session_factory=db.provided.session)
    email_code_service = providers.Factory(
        EmailCodeService, repository=email_code_repository, mail_service=mail_service,
    )

    auth_service = providers.Factory(
        AuthService,
        user_repository=user_repository,
        storage_service=storage_service,
        email_code_service=email_code_service,
    )
    oauth_repository = providers.Factory(OAuthRepository, session_factory=db.provided.session)
    oauth_service = providers.Factory(OAuthService, repository=oauth_repository, auth_service=auth_service)
    user_service = providers.Factory(UserService, user_repository=user_repository)

    address_repository = providers.Factory(AddressRepository, session_factory=db.provided.session)
    profile_service = providers.Factory(ProfileService, user_repository=user_repository,
                                        address_repository=address_repository, email_code_service=email_code_service)
