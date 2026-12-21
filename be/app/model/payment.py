from sqlalchemy import BigInteger, CheckConstraint, Index, UniqueConstraint, text
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class Payment(ShopRecord, table=True):
    __tablename__ = "payments"
    __table_args__ = (
        UniqueConstraint("id", "method", name="uq_payments_id_method"),
        UniqueConstraint("method", "external_session_id", name="uq_payments_session"),
        UniqueConstraint("method", "external_transaction_id", name="uq_payments_transaction"),
        CheckConstraint("amount_minor >= 0", name="ck_payments_amount"),
        CheckConstraint("currency = 'VND'", name="ck_payments_currency"),
        CheckConstraint(
            "status IN ('PENDING', 'PAID', 'FAILED', 'EXPIRED', 'REFUNDED')",
            name="ck_payments_status",
        ),
        Index(
            "uq_payments_successful_order",
            "order_id",
            unique=True,
            postgresql_where=text("status = 'PAID'"),
        ),
    )

    order_id: int = Field(foreign_key="orders.id", index=True)
    method: str
    external_session_id: str | None = None
    external_transaction_id: str | None = None
    status: str
    amount_minor: int = Field(sa_type=BigInteger)
    currency: str = Field(max_length=3)
