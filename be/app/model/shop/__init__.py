"""Shop tables registered together for Alembic and existing imports."""

from .addresses import UserAddress
from .base import ShopRecord
from .cart import Cart, CartItem
from .catalog import (
    BicycleSpecs,
    Brand,
    Category,
    Product,
    ProductImage,
    ProductVariant,
)
from .inventory import Inventory, InventoryReservation
from .orders import Order, OrderItem
from .payments import Payment, PaymentEvent
from .promotions import OrderDiscount, Promotion, PromotionProduct, VipTier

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
