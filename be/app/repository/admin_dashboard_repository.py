"""Database aggregations for BS-15 admin dashboard."""

from datetime import UTC, date, datetime, time, timedelta, timezone

from sqlalchemy import and_, case, func, select
from sqlalchemy.orm import Session

from app.model.inventory import Inventory
from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant
from app.model.user import User
from app.schema.admin_dashboard_schema import (
    AdminDashboardInventorySummary,
    AdminDashboardLowStockItem,
    AdminDashboardRecentOrder,
    AdminDashboardResponse,
    AdminDashboardRevenuePoint,
)

LOW_STOCK_THRESHOLD = 3
LOW_STOCK_LIMIT = 8
RECENT_ORDERS_LIMIT = 6
REVENUE_PERIODS: dict[str, tuple[str, int]] = {
    "day": ("day", 30),
    "month": ("month", 12),
    "year": ("year", 5),
}


def _add_months(first_of_month: date, months: int) -> date:
    index = first_of_month.month - 1 + months
    return date(first_of_month.year + index // 12, index % 12 + 1, 1)


class AdminDashboardRepository:
    def get_revenue_series(
        self,
        session: Session,
        brand_id: int | None = None,
        product_id: int | None = None,
        period: str = "day",
    ) -> list[AdminDashboardRevenuePoint]:
        unit, count = REVENUE_PERIODS[period]
        today = datetime.now(UTC).date()
        if unit == "day":
            buckets = [today - timedelta(days=count - 1 - i) for i in range(count)]
        elif unit == "month":
            first_of_month = today.replace(day=1)
            buckets = [_add_months(first_of_month, i - (count - 1)) for i in range(count)]
        else:
            buckets = [date(today.year - (count - 1) + i, 1, 1) for i in range(count)]
        start = buckets[0]

        paid_predicate = and_(
            func.upper(Order.payment_status) == "PAID",
            func.upper(Order.status) != "CANCELLED",
            Order.created_at >= datetime.combine(start, time.min, tzinfo=UTC),
        )
        bucket = func.date(func.date_trunc(unit, Order.created_at))

        if brand_id is None and product_id is None:
            rows = session.execute(
                select(
                    bucket.label("bucket"),
                    func.coalesce(func.sum(Order.total_minor), 0),
                    func.count(Order.id),
                )
                .where(paid_predicate)
                .group_by(bucket)
            ).all()
        else:
            # Filtered: sum only the matching order lines, so an order is never counted twice.
            filters = []
            if product_id is not None:
                filters.append(Product.id == product_id)
            if brand_id is not None:
                filters.append(Product.brand_id == brand_id)
            rows = session.execute(
                select(
                    bucket.label("bucket"),
                    func.coalesce(func.sum(OrderItem.unit_price_minor * OrderItem.quantity), 0),
                    func.count(func.distinct(Order.id)),
                )
                .select_from(OrderItem)
                .join(Order, Order.id == OrderItem.order_id)
                .join(ProductVariant, ProductVariant.id == OrderItem.variant_id)
                .join(Product, Product.id == ProductVariant.product_id)
                .where(paid_predicate, *filters)
                .group_by(bucket)
            ).all()

        by_bucket: dict[date, tuple[int, int]] = {
            day: (int(revenue or 0), int(count_ or 0)) for day, revenue, count_ in rows
        }
        points = []
        for day in buckets:
            revenue, count_ = by_bucket.get(day, (0, 0))
            points.append(AdminDashboardRevenuePoint(date=day, revenue_minor=revenue, paid_orders=count_))
        return points

    def analytics(self, session: Session, days: int):
        vietnam = timezone(timedelta(hours=7))
        tomorrow = datetime.now(vietnam).date() + timedelta(days=1)
        end = datetime.combine(tomorrow, time.min, tzinfo=vietnam)
        paid = select(Order.id, Order.status, Order.total_minor).where(
            Order.payment_status == "PAID", Order.status != "CANCELLED",
            Order.created_at >= end - timedelta(days=days), Order.created_at < end,
        ).cte("paid")
        status_rows = session.execute(select(
            paid.c.status, func.count(), func.sum(paid.c.total_minor)
        ).group_by(paid.c.status)).all()
        quantity = func.sum(OrderItem.quantity).label("quantity")
        lines = select(quantity).select_from(OrderItem).join(paid, paid.c.id == OrderItem.order_id)
        products = session.execute(
            lines.add_columns(Product.id.label("product_id"), Product.name)
            .join(ProductVariant, ProductVariant.id == OrderItem.variant_id)
            .join(Product, Product.id == ProductVariant.product_id)
            .group_by(Product.id, Product.name).order_by(quantity.desc(), Product.id).limit(10)
        ).mappings().all()
        sold = lines.add_columns(OrderItem.sku_at_purchase.label("sku")).group_by(
            OrderItem.sku_at_purchase).subquery()
        skus = session.execute(
            select(sold.c.sku, sold.c.quantity, func.coalesce(
                Inventory.on_hand - Inventory.reserved, 0).label("available_quantity"))
            .outerjoin(ProductVariant, ProductVariant.sku == sold.c.sku)
            .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
            .order_by(sold.c.quantity.desc(), sold.c.sku).limit(10)
        ).mappings().all()
        return dict(top_products=products, top_skus=skus,
                    status_counts={status: count for status, count, _ in status_rows},
                    paid_orders=sum(row[1] for row in status_rows),
                    revenue_minor=sum(row[2] for row in status_rows))

    def get_summary(self, session: Session) -> AdminDashboardResponse:
        active_products = (
            session.scalar(
                select(func.count(Product.id)).where(Product.is_active.is_(True))
            )
            or 0
        )

        total_orders = session.scalar(select(func.count(Order.id))) or 0

        paid_predicate = and_(
            func.upper(Order.payment_status) == "PAID",
            func.upper(Order.status) != "CANCELLED",
        )
        paid_orders_raw, revenue_raw = session.execute(
            select(
                func.count(Order.id),
                func.coalesce(func.sum(Order.total_minor), 0),
            ).where(paid_predicate)
        ).one()

        available_expr = func.coalesce(Inventory.on_hand, 0) - func.coalesce(
            Inventory.reserved, 0
        )
        active_variant_predicate = and_(
            Product.is_active.is_(True),
            ProductVariant.is_active.is_(True),
        )

        total_skus, total_available, healthy_skus, low_stock_skus, out_of_stock_skus = (
            session.execute(
                select(
                    func.count(ProductVariant.id),
                    func.coalesce(func.sum(available_expr), 0),
                    func.coalesce(
                        func.sum(case((available_expr > LOW_STOCK_THRESHOLD, 1), else_=0)),
                        0,
                    ),
                    func.coalesce(
                        func.sum(
                            case(
                                (
                                    and_(
                                        available_expr >= 1,
                                        available_expr <= LOW_STOCK_THRESHOLD,
                                    ),
                                    1,
                                ),
                                else_=0,
                            )
                        ),
                        0,
                    ),
                    func.coalesce(
                        func.sum(case((available_expr <= 0, 1), else_=0)),
                        0,
                    ),
                )
                .select_from(ProductVariant)
                .join(Product, Product.id == ProductVariant.product_id)
                .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
                .where(active_variant_predicate)
            ).one()
        )

        low_stock_rows = session.execute(
            select(
                ProductVariant,
                Product.name,
                Product.slug,
                func.coalesce(Inventory.on_hand, 0),
                func.coalesce(Inventory.reserved, 0),
                available_expr.label("available_quantity"),
            )
            .join(Product, Product.id == ProductVariant.product_id)
            .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
            .where(active_variant_predicate, available_expr <= LOW_STOCK_THRESHOLD)
            .order_by(available_expr.asc(), ProductVariant.id.asc())
            .limit(LOW_STOCK_LIMIT)
        ).all()

        product_ids = list({variant.product_id for variant, *_ in low_stock_rows})
        image_by_product: dict[int, str] = {}
        if product_ids:
            image_rows = session.execute(
                select(ProductImage.product_id, ProductImage.url)
                .where(ProductImage.product_id.in_(product_ids))
                .order_by(
                    ProductImage.product_id.asc(),
                    ProductImage.sort_order.asc(),
                    ProductImage.id.asc(),
                )
            ).all()
            for product_id, image_url in image_rows:
                image_by_product.setdefault(product_id, image_url)

        low_stock_items = [
            AdminDashboardLowStockItem(
                variant_id=variant.id,
                product_id=variant.product_id,
                product_name=product_name,
                product_slug=product_slug,
                sku=variant.sku,
                size=variant.size,
                color=variant.color,
                image_url=image_by_product.get(variant.product_id),
                on_hand=int(on_hand),
                reserved=int(reserved),
                available_quantity=int(available_qty),
            )
            for variant, product_name, product_slug, on_hand, reserved, available_qty in low_stock_rows
        ]

        item_counts = (
            select(
                OrderItem.order_id,
                func.coalesce(func.sum(OrderItem.quantity), 0).label("item_count"),
            )
            .group_by(OrderItem.order_id)
            .subquery()
        )
        recent_rows = session.execute(
            select(Order, User, func.coalesce(item_counts.c.item_count, 0))
            .join(User, User.id == Order.user_id)
            .outerjoin(item_counts, item_counts.c.order_id == Order.id)
            .order_by(Order.created_at.desc(), Order.id.desc())
            .limit(RECENT_ORDERS_LIMIT)
        ).all()

        recent_orders = [
            AdminDashboardRecentOrder(
                order_code=order.order_code,
                status=order.status,
                payment_status=order.payment_status,
                created_at=order.created_at,
                currency=order.currency,
                total_minor=int(order.total_minor),
                item_count=int(item_count),
                recipient_name=order.recipient_name,
                customer_name=user.full_name,
                customer_email=user.email,
            )
            for order, user, item_count in recent_rows
        ]

        return AdminDashboardResponse(
            active_products=int(active_products),
            total_orders=int(total_orders),
            paid_orders=int(paid_orders_raw or 0),
            revenue_minor=int(revenue_raw or 0),
            currency="VND",
            inventory_summary=AdminDashboardInventorySummary(
                total_skus=int(total_skus or 0),
                total_available=int(total_available or 0),
                healthy_skus=int(healthy_skus or 0),
                low_stock_skus=int(low_stock_skus or 0),
                out_of_stock_skus=int(out_of_stock_skus or 0),
            ),
            low_stock_items=low_stock_items,
            recent_orders=recent_orders,
        )
