from sqlalchemy import select

from app.model.admin_commerce import InternalNote, InventoryMovement
from app.model.inventory import Inventory
from app.model.order import Order
from app.model.product import Product
from app.model.product_variant import ProductVariant
from app.model.user import User


class AdminCommerceRepository:
    @staticmethod
    def customer(session, customer_id, lock=False):
        query = select(User).where(User.id == customer_id, User.role == "customer")
        return session.scalar(query.with_for_update() if lock else query)

    @staticmethod
    def order(session, code):
        return session.scalar(select(Order).where(Order.order_code == code))

    @staticmethod
    def notes(session, owner):
        return session.scalars(select(InternalNote).filter_by(**owner).order_by(InternalNote.id.desc())).all()

    @staticmethod
    def list_records(session, model, ordering):
        return list(session.scalars(select(model).order_by(ordering, model.id)))

    @staticmethod
    def lock_stock_batch(session, skus):
        variants = select(ProductVariant).where(ProductVariant.sku.in_(skus))
        products = list(session.scalars(select(Product).where(
            Product.id.in_(variants.with_only_columns(ProductVariant.product_id))
        ).order_by(Product.id).with_for_update()))
        by_sku = {v.sku: v for v in session.scalars(variants.order_by(ProductVariant.id).with_for_update())}
        stocks = session.scalars(select(Inventory).where(
            Inventory.variant_id.in_([v.id for v in by_sku.values()])
        ).order_by(Inventory.variant_id).with_for_update())
        return products, by_sku, {stock.variant_id: stock for stock in stocks}

    @staticmethod
    def movements(session, sku, limit, before):
        query = select(InventoryMovement)
        if sku is not None:
            query = query.where(InventoryMovement.sku == sku)
        if before is not None:
            query = query.where(InventoryMovement.id < before)
        return list(session.scalars(query.order_by(InventoryMovement.id.desc()).limit(limit)))
