"""SQLModel tables for the CycleGo shop."""

from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKeyConstraint,
    Index,
    UniqueConstraint,
    func,
    text,
)
from sqlmodel import Field, SQLModel


class ShopRecord(SQLModel):
    id: int | None = Field(default=None, primary_key=True)


class UserAddress(ShopRecord, table=True):
    __tablename__ = "user_addresses"
    __table_args__ = (
        Index(
            "uq_user_addresses_default",
            "user_id",
            unique=True,
            postgresql_where=text("is_default"),
        ),
    )

    user_id: int = Field(foreign_key="users.id", index=True)
    recipient_name: str
    recipient_phone: str
    address_text: str
    is_default: bool = Field(default=False, sa_column_kwargs={"server_default": text("false")})


class Category(ShopRecord, table=True):
    __tablename__ = "categories"

    name: str
    slug: str = Field(unique=True)


class Brand(ShopRecord, table=True):
    __tablename__ = "brands"

    name: str
    slug: str = Field(unique=True)
    logo_url: str | None = None


class Product(ShopRecord, table=True):
    __tablename__ = "products"
    __table_args__ = (
        CheckConstraint("product_type IN ('bicycle', 'accessory')", name="ck_products_type"),
        UniqueConstraint("id", "product_type", name="uq_products_id_type"),
    )

    category_id: int = Field(foreign_key="categories.id", index=True)
    brand_id: int | None = Field(default=None, foreign_key="brands.id", index=True)
    name: str
    slug: str = Field(unique=True)
    product_type: str
    is_active: bool = Field(default=True, sa_column_kwargs={"server_default": text("true")})


class BicycleSpecs(SQLModel, table=True):
    __tablename__ = "bicycle_specs"
    __table_args__ = (
        ForeignKeyConstraint(
            ["product_id", "product_type"], ["products.id", "products.product_type"]
        ),
        CheckConstraint("product_type = 'bicycle'", name="ck_bicycle_specs_type"),
        CheckConstraint("wheel_size_inches > 0", name="ck_bicycle_specs_wheel_size"),
        CheckConstraint("gear_count > 0", name="ck_bicycle_specs_gear_count"),
    )

    product_id: int = Field(primary_key=True)
    product_type: str = Field(default="bicycle", sa_column_kwargs={"server_default": "bicycle"})
    wheel_size_inches: Decimal | None = Field(default=None, max_digits=5, decimal_places=2)
    frame_material: str | None = None
    brake_type: str | None = None
    gear_count: int | None = None


class ProductVariant(ShopRecord, table=True):
    __tablename__ = "product_variants"
    __table_args__ = (
        UniqueConstraint("id", "product_id", name="uq_product_variants_id_product"),
        CheckConstraint("unit_price_minor >= 0", name="ck_product_variants_price"),
        CheckConstraint("btrim(size) <> ''", name="ck_product_variants_size"),
        CheckConstraint("btrim(color) <> ''", name="ck_product_variants_color"),
        Index(
            "uq_product_variants_options",
            "product_id",
            text("lower(btrim(size))"),
            text("lower(btrim(color))"),
            unique=True,
            postgresql_nulls_not_distinct=True,
        ),
    )

    product_id: int = Field(foreign_key="products.id")
    sku: str = Field(unique=True)
    size: str | None = None
    color: str | None = None
    unit_price_minor: int = Field(sa_type=BigInteger)
    is_active: bool = Field(default=True, sa_column_kwargs={"server_default": text("true")})


class ProductImage(ShopRecord, table=True):
    __tablename__ = "product_images"
    __table_args__ = (
        ForeignKeyConstraint(
            ["variant_id", "product_id"], ["product_variants.id", "product_variants.product_id"]
        ),
        CheckConstraint("sort_order >= 0", name="ck_product_images_sort_order"),
    )

    product_id: int = Field(foreign_key="products.id", index=True)
    variant_id: int | None = None
    url: str
    sort_order: int = Field(default=0, sa_column_kwargs={"server_default": "0"})


class Cart(ShopRecord, table=True):
    __tablename__ = "carts"
    __table_args__ = (
        Index(
            "uq_carts_active_user",
            "user_id",
            unique=True,
            postgresql_where=text("status = 'active'"),
        ),
    )

    user_id: int = Field(foreign_key="users.id", index=True)
    status: str = Field(default="active", sa_column_kwargs={"server_default": "active"})


class CartItem(ShopRecord, table=True):
    __tablename__ = "cart_items"
    __table_args__ = (
        UniqueConstraint("cart_id", "variant_id", name="uq_cart_items_variant"),
        CheckConstraint("quantity > 0", name="ck_cart_items_quantity"),
    )

    cart_id: int = Field(foreign_key="carts.id", ondelete="CASCADE")
    variant_id: int = Field(foreign_key="product_variants.id")
    quantity: int


class Order(ShopRecord, table=True):
    __tablename__ = "orders"
    __table_args__ = (
        UniqueConstraint("user_id", "checkout_key", name="uq_orders_checkout_key"),
        CheckConstraint(
            "subtotal_minor >= 0 AND discount_minor BETWEEN 0 AND subtotal_minor "
            "AND shipping_fee_minor >= 0 "
            "AND total_minor = subtotal_minor - discount_minor + shipping_fee_minor",
            name="ck_orders_totals",
        ),
    )

    user_id: int = Field(foreign_key="users.id")
    order_code: str = Field(unique=True)
    checkout_key: str
    checkout_fingerprint: str
    status: str
    created_at: datetime | None = Field(
        default=None,
        nullable=False,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"server_default": func.now()},
    )
    completed_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    recipient_name: str
    recipient_phone: str
    shipping_address_text: str
    currency: str = Field(max_length=3)
    subtotal_minor: int = Field(sa_type=BigInteger)
    discount_minor: int = Field(sa_type=BigInteger)
    shipping_fee_minor: int = Field(sa_type=BigInteger)
    total_minor: int = Field(sa_type=BigInteger)


class OrderItem(ShopRecord, table=True):
    __tablename__ = "order_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_order_items_quantity"),
        CheckConstraint("unit_price_minor >= 0", name="ck_order_items_price"),
    )

    order_id: int = Field(foreign_key="orders.id", index=True)
    variant_id: int = Field(foreign_key="product_variants.id")
    sku_at_purchase: str
    product_name_at_purchase: str
    size_at_purchase: str | None = None
    color_at_purchase: str | None = None
    unit_price_minor: int = Field(sa_type=BigInteger)
    quantity: int


class Inventory(SQLModel, table=True):
    __tablename__ = "inventory"
    __table_args__ = (
        CheckConstraint("reserved BETWEEN 0 AND on_hand", name="ck_inventory_quantities"),
    )

    variant_id: int = Field(primary_key=True, foreign_key="product_variants.id")
    on_hand: int = Field(default=0, sa_column_kwargs={"server_default": "0"})
    reserved: int = Field(default=0, sa_column_kwargs={"server_default": "0"})


class InventoryReservation(ShopRecord, table=True):
    __tablename__ = "inventory_reservations"
    __table_args__ = (
        UniqueConstraint("order_id", "variant_id", name="uq_inventory_reservations_variant"),
        CheckConstraint("quantity > 0", name="ck_inventory_reservations_quantity"),
    )

    order_id: int = Field(foreign_key="orders.id")
    variant_id: int = Field(foreign_key="inventory.variant_id", index=True)
    quantity: int
    expires_at: datetime = Field(sa_type=DateTime(timezone=True), index=True)
    status: str


class Payment(ShopRecord, table=True):
    __tablename__ = "payments"
    __table_args__ = (
        UniqueConstraint("id", "method", name="uq_payments_id_method"),
        UniqueConstraint("method", "external_session_id", name="uq_payments_session"),
        UniqueConstraint("method", "external_transaction_id", name="uq_payments_transaction"),
        CheckConstraint("amount_minor >= 0", name="ck_payments_amount"),
        Index(
            "uq_payments_successful_order",
            "order_id",
            unique=True,
            postgresql_where=text("status = 'succeeded'"),
        ),
    )

    order_id: int = Field(foreign_key="orders.id", index=True)
    method: str
    external_session_id: str | None = None
    external_transaction_id: str | None = None
    status: str
    amount_minor: int = Field(sa_type=BigInteger)
    currency: str = Field(max_length=3)


class PaymentEvent(ShopRecord, table=True):
    __tablename__ = "payment_events"
    __table_args__ = (
        ForeignKeyConstraint(["payment_id", "method"], ["payments.id", "payments.method"]),
        UniqueConstraint("method", "external_event_id", name="uq_payment_events_external"),
    )

    payment_id: int | None = Field(default=None, index=True)
    method: str
    external_event_id: str
    event_type: str
    processing_status: str
    received_at: datetime | None = Field(
        default=None,
        nullable=False,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"server_default": func.now()},
    )
    processed_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))


class VipTier(ShopRecord, table=True):
    __tablename__ = "vip_tiers"
    __table_args__ = (
        CheckConstraint("min_completed_spend_minor >= 0", name="ck_vip_tiers_threshold"),
    )

    code: str = Field(unique=True)
    min_completed_spend_minor: int = Field(sa_type=BigInteger, unique=True)


class Promotion(ShopRecord, table=True):
    __tablename__ = "promotions"
    __table_args__ = (
        CheckConstraint("kind IN ('sale', 'combo', 'vip')", name="ck_promotions_kind"),
        CheckConstraint(
            "(kind = 'vip') = (vip_tier_id IS NOT NULL)", name="ck_promotions_vip_tier"
        ),
        CheckConstraint(
            "(discount_type = 'fixed' AND discount_value > 0) OR "
            "(discount_type = 'percent' AND discount_value BETWEEN 1 AND 10000)",
            name="ck_promotions_discount",
        ),
        CheckConstraint("ends_at > starts_at", name="ck_promotions_dates"),
    )

    vip_tier_id: int | None = Field(default=None, foreign_key="vip_tiers.id")
    name: str
    kind: str
    discount_type: str
    discount_value: int = Field(sa_type=BigInteger)
    starts_at: datetime = Field(sa_type=DateTime(timezone=True))
    ends_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    is_active: bool = Field(default=True, sa_column_kwargs={"server_default": text("true")})


class PromotionProduct(ShopRecord, table=True):
    __tablename__ = "promotion_products"
    __table_args__ = (
        UniqueConstraint("promotion_id", "product_id", name="uq_promotion_products_product"),
        CheckConstraint("min_quantity > 0", name="ck_promotion_products_quantity"),
    )

    promotion_id: int = Field(foreign_key="promotions.id", ondelete="CASCADE")
    product_id: int = Field(foreign_key="products.id", index=True)
    min_quantity: int


class OrderDiscount(ShopRecord, table=True):
    __tablename__ = "order_discounts"
    __table_args__ = (CheckConstraint("amount_minor > 0", name="ck_order_discounts_amount"),)

    order_id: int = Field(foreign_key="orders.id", index=True)
    promotion_id: int = Field(foreign_key="promotions.id")
    promotion_name_at_purchase: str
    promotion_kind_at_purchase: str
    amount_minor: int = Field(sa_type=BigInteger)
