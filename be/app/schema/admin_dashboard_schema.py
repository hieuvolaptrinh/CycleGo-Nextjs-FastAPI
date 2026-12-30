"""Schemas for BS-15 admin dashboard real-time metrics."""

from datetime import date, datetime

from pydantic import BaseModel


class AdminDashboardInventorySummary(BaseModel):
    total_skus: int
    total_available: int
    healthy_skus: int
    low_stock_skus: int
    out_of_stock_skus: int


class AdminDashboardLowStockItem(BaseModel):
    variant_id: int
    product_id: int
    product_name: str
    product_slug: str
    sku: str
    size: str | None = None
    color: str | None = None
    image_url: str | None = None
    on_hand: int
    reserved: int
    available_quantity: int


class AdminDashboardRecentOrder(BaseModel):
    order_code: str
    status: str
    payment_status: str | None = None
    created_at: datetime
    currency: str
    total_minor: int
    item_count: int
    recipient_name: str
    customer_name: str | None = None
    customer_email: str | None = None


class AdminDashboardRevenuePoint(BaseModel):
    date: date
    revenue_minor: int
    paid_orders: int


class AdminDashboardResponse(BaseModel):
    active_products: int
    total_orders: int
    paid_orders: int
    revenue_minor: int
    currency: str = "VND"
    inventory_summary: AdminDashboardInventorySummary
    low_stock_items: list[AdminDashboardLowStockItem]
    recent_orders: list[AdminDashboardRecentOrder]


class TopProduct(BaseModel):
    product_id: int
    name: str
    quantity: int


class TopSku(BaseModel):
    sku: str
    quantity: int
    available_quantity: int


class DashboardAnalytics(BaseModel):
    top_products: list[TopProduct]
    top_skus: list[TopSku]
    status_counts: dict[str, int]
    revenue_minor: int
    paid_orders: int
