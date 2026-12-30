"""Register all CycleGo shop tables with SQLModel metadata."""

from app.model.admin_commerce import CustomerGroup, InternalNote, InventoryMovement
from app.model.email_code import EmailCode
from app.model.auth_session import AuthSession
from app.model.oauth_ticket import OAuthTicket
from app.model.bicycle_specs import BicycleSpecs
from app.model.brand import Brand
from app.model.cart import Cart
from app.model.cart_item import CartItem
from app.model.category import Category
from app.model.inventory import Inventory
from app.model.inventory_reservation import InventoryReservation
from app.model.order import Order
from app.model.order_email import OrderEmail
from app.model.order_discount import OrderDiscount
from app.model.order_item import OrderItem
from app.model.order_status_history import OrderStatusHistory
from app.model.payment import Payment
from app.model.payment_event import PaymentEvent
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant
from app.model.promotion_variant import PromotionVariant
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct
from app.model.shop_record import ShopRecord
from app.model.user import User
from app.model.user_address import UserAddress
from app.model.vip_tier import VipTier

__all__ = [
    "CustomerGroup", "InternalNote", "InventoryMovement", "PromotionVariant",
    "EmailCode",
    "AuthSession",
    "OAuthTicket",
    "BicycleSpecs",
    "Brand",
    "Cart",
    "CartItem",
    "Category",
    "Inventory",
    "InventoryReservation",
    "Order",
    "OrderEmail",
    "OrderDiscount",
    "OrderItem",
    "OrderStatusHistory",
    "Payment",
    "PaymentEvent",
    "Product",
    "ProductImage",
    "ProductVariant",
    "Promotion",
    "PromotionProduct",
    "ShopRecord",
    "User",
    "UserAddress",
    "VipTier",
]
