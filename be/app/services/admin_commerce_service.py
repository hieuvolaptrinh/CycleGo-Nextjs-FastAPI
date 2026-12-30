from sqlalchemy.exc import IntegrityError

from app.core.exceptions_handler import ConflictError, NotFoundError, ValidationError
from app.model.admin_commerce import CustomerGroup, InternalNote
from app.model.inventory import Inventory
from app.model.vip_tier import VipTier
from app.repository.admin_commerce_repository import AdminCommerceRepository
from app.schema.admin_commerce_schema import GroupInfo, MovementInfo, NoteInfo, TierInfo
from app.schema.admin_inventory_schema import AdminInventoryResponse


class AdminCommerceService:
    def __init__(self, session_factory):
        self.session_factory = session_factory
        self.repository = AdminCommerceRepository()

    def notes(self, *, order_code=None, customer_id=None, payload=None, admin_id=None):
        with self.session_factory() as session, session.begin():
            if order_code is not None:
                order = self.repository.order(session, order_code)
                if order is None:
                    raise NotFoundError("Không tìm thấy đơn hàng")
                owner = {"order_id": order.id}
            else:
                if self.repository.customer(session, customer_id) is None:
                    raise NotFoundError("Không tìm thấy khách hàng")
                owner = {"customer_id": customer_id}
            if payload is None:
                return [NoteInfo.model_validate(note, from_attributes=True)
                        for note in self.repository.notes(session, owner)]
            note = InternalNote(**owner, admin_id=admin_id, body=payload.body)
            session.add(note)
            session.flush()
            return NoteInfo.model_validate(note, from_attributes=True)

    def groups(self):
        return self._list(CustomerGroup, CustomerGroup.name, GroupInfo)

    def tiers(self):
        return self._list(VipTier, VipTier.min_completed_spend_minor, TierInfo)

    def _list(self, model, ordering, schema):
        with self.session_factory() as session:
            return [schema.model_validate(row, from_attributes=True)
                    for row in self.repository.list_records(session, model, ordering)]

    def group(self, payload, group_id=None):
        return self._write(CustomerGroup, GroupInfo, group_id, payload)

    def tier(self, payload, tier_id=None):
        return self._write(VipTier, TierInfo, tier_id, payload)

    def _write(self, model, schema, record_id, payload):
        try:
            with self.session_factory() as session, session.begin():
                row = model() if record_id is None else session.get(model, record_id, with_for_update=True)
                if row is None:
                    raise NotFoundError("Không tìm thấy bản ghi")
                if payload is None:
                    session.delete(row)
                    return {"id": record_id, "deleted": True}
                for field in payload.model_fields_set:
                    setattr(row, field, getattr(payload, field))
                session.add(row)
                session.flush()
                return schema.model_validate(row, from_attributes=True)
        except IntegrityError as error:
            if error.orig.pgcode in {"23505", "23503"}:
                raise ConflictError("Bản ghi trùng hoặc đang được sử dụng") from None
            raise

    def assign_group(self, customer_id, group_id):
        with self.session_factory() as session, session.begin():
            customer = self.repository.customer(session, customer_id, lock=True)
            if customer is None:
                raise NotFoundError("Không tìm thấy khách hàng")
            if group_id is not None and session.get(CustomerGroup, group_id, with_for_update=True) is None:
                raise NotFoundError("Không tìm thấy nhóm khách hàng")
            customer.group_id = group_id
            return {"customer_id": customer_id, "group_id": group_id}

    def movements(self, sku, limit, before):
        with self.session_factory() as session:
            return [MovementInfo.model_validate(row, from_attributes=True)
                    for row in self.repository.movements(session, sku, limit, before)]

    def bulk_stock(self, payload):
        skus = [item.sku for item in payload.items]
        if len(set(skus)) != len(skus):
            raise ValidationError("SKU trùng trong danh sách")
        with self.session_factory() as session, session.begin():
            products, variants, stocks = self.repository.lock_stock_batch(session, skus)
            if set(skus) != variants.keys():
                raise NotFoundError("Không tìm thấy SKU")
            for product in products:
                product.version += 1
            result = []
            for item in payload.items:
                variant = variants[item.sku]
                stock = stocks.get(variant.id) or Inventory(variant_id=variant.id)
                if item.on_hand < stock.reserved:
                    raise ConflictError("Tồn kho thấp hơn số lượng đang giữ")
                stock.on_hand = item.on_hand
                session.add(stock)
                result.append(AdminInventoryResponse(
                    variant_id=variant.id, product_id=variant.product_id, sku=item.sku,
                    on_hand=stock.on_hand, reserved=stock.reserved,
                    available_quantity=stock.on_hand - stock.reserved,
                ))
            return result
