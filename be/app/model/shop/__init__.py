"""Register all CycleGo shop tables for Alembic."""

from app.commerce._model import ShopRecord
from app.commerce.bicycle_specs.model import BicycleSpecs
from app.commerce.brand.model import Brand
from app.commerce.cart.model import Cart
from app.commerce.cart_item.model import CartItem
from app.commerce.category.model import Category
from app.commerce.inventory.model import Inventory
from app.commerce.inventory_reservation.model import InventoryReservation
from app.commerce.order.model import Order
from app.commerce.order_discount.model import OrderDiscount
from app.commerce.order_item.model import OrderItem
from app.commerce.payment.model import Payment
from app.commerce.payment_event.model import PaymentEvent
from app.commerce.product.model import Product
from app.commerce.product_image.model import ProductImage
from app.commerce.product_variant.model import ProductVariant
from app.commerce.promotion.model import Promotion
from app.commerce.promotion_product.model import PromotionProduct
from app.commerce.user_address.model import UserAddress
from app.commerce.vip_tier.model import VipTier

__all__ = [
    "BicycleSpecs",
    "Brand",
    "Cart",
    "CartItem",
    "Category",
    "Inventory",
    "InventoryReservation",
    "Order",
    "OrderDiscount",
    "OrderItem",
    "Payment",
    "PaymentEvent",
    "Product",
    "ProductImage",
    "ProductVariant",
    "Promotion",
    "PromotionProduct",
    "ShopRecord",
    "UserAddress",
    "VipTier",
]
