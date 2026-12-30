from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select

from app.model.inventory import Inventory
from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.product import Product
from app.model.product_variant import ProductVariant


class AICommerceRepository:
    def __init__(self, session_factory):
        self.session_factory = session_factory

    def my_orders(self, user_id, limit):
        query = select(Order.order_code, Order.status, Order.total_minor).where(
            Order.user_id == user_id).order_by(Order.created_at.desc(), Order.id.desc()).limit(limit)
        with self.session_factory() as session:
            return session.execute(query).all()

    def sales(self):
        end = datetime.now(UTC)
        middle = end - timedelta(days=30)
        recent = Order.created_at >= middle
        query = select(recent, func.sum(Order.total_minor), func.count(Order.id)).where(
            Order.payment_status == "PAID", Order.status != "CANCELLED",
            Order.created_at >= middle - timedelta(days=30), Order.created_at < end).group_by(recent)
        with self.session_factory() as session:
            return {current: (int(revenue), count) for current, revenue, count in session.execute(query)}

    def top_skus(self, limit, restock):
        sold = select(OrderItem.variant_id, func.sum(OrderItem.quantity).label("quantity")).join(
            Order, Order.id == OrderItem.order_id).where(
                Order.payment_status == "PAID", Order.status != "CANCELLED",
                Order.created_at >= datetime.now(UTC) - timedelta(days=30)
            ).group_by(OrderItem.variant_id).subquery()
        available = func.coalesce(Inventory.on_hand - Inventory.reserved, 0)
        query = select(ProductVariant.sku, sold.c.quantity, available).select_from(ProductVariant).join(
            sold, sold.c.variant_id == ProductVariant.id).join(Product, Product.id == ProductVariant.product_id
            ).outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
        if restock:
            shortage = sold.c.quantity * 14 - available * 30
            query = query.where(Product.is_active, ProductVariant.is_active, shortage > 0).order_by(shortage.desc())
        query = query.order_by(sold.c.quantity.desc(), ProductVariant.sku).limit(limit)
        with self.session_factory() as session:
            return session.execute(query).all()
