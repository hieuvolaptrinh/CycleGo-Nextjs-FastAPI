from email.message import EmailMessage
from html import escape

from loguru import logger

from app.core.config import configs
from app.core.exceptions_handler import AppError, ConflictError, NotFoundError
from app.model.order import Order
from app.model.order_item import OrderItem
from app.repository.order_repository import OrderRepository
from app.services.mail_service import MailService


def money(amount: int) -> str:
    return f"{amount:,}".replace(",", ".") + " ₫"


def confirmation_message(order: Order, items: list[OrderItem], recipient: str) -> EmailMessage:
    message = EmailMessage()
    message["From"] = configs.MAILTRAP_SENDER
    message["To"] = recipient
    message["Subject"] = f"CycleGo · Đã thanh toán đơn {order.order_code}"
    rows = []
    for item in items:
        variant = " · ".join(filter(None, [item.size_at_purchase, item.color_at_purchase]))
        extras = [f"{key}: {value}" for key, value in item.options_at_purchase.items()
                  if key not in {"Size", "Màu sắc"}]
        variant = " · ".join(filter(None, [variant, *extras]))
        name = item.product_name_at_purchase + (f" ({variant})" if variant else "")
        rows.append((f"{name} × {item.quantity}", money(item.quantity * item.unit_price_minor)))
    rows.append(("Tạm tính", money(order.subtotal_minor)))
    if order.discount_minor:
        rows.append(("Giảm giá", "−" + money(order.discount_minor)))
    rows.append(("Phí giao hàng", money(order.shipping_fee_minor)))
    total = money(order.total_minor)
    greeting = f"Cảm ơn {order.recipient_name} đã mua hàng tại CycleGo."
    message.set_content("\n".join([greeting, f"Mã đơn {order.order_code}",
        *(f"{label}: {value}" for label, value in rows), f"Đã thanh toán: {total}"]))
    lines = "".join(
        f'<tr><td style="padding:10px 0;border-bottom:1px solid #e2e8f0;vertical-align:top;overflow-wrap:anywhere">{escape(label)}</td>'
        f'<td align="right" style="padding:10px 0 10px 12px;border-bottom:1px solid #e2e8f0;vertical-align:top;white-space:nowrap">{value}</td></tr>'
        for label, value in rows
    )
    message.add_alternative(f"""
    <html lang="vi"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
    <body style="margin:0;background:#f1f5f9;font:16px/1.5 Arial,sans-serif;color:#142d47">
    <div style="max-width:560px;margin:0 auto;background:white;padding:20px;overflow-wrap:anywhere">
      <div style="background:#142d47;color:white;padding:14px;font-size:22px;font-weight:bold">CycleGo</div>
      <h1 style="font-size:24px">Thanh toán thành công</h1>
      <p>{escape(greeting)}</p><p>Mã đơn <b>{escape(order.order_code)}</b></p>
      <table width="100%" style="border-collapse:collapse;font-size:15px;color:#142d47">{lines}</table>
      <p style="font-size:18px;color:#aa4100"><b>Đã thanh toán · {total}</b></p>
      <p>Bạn có thể theo dõi đơn trong mục Đơn hàng của tôi trên CycleGo.</p>
    </div></body></html>""", subtype="html")
    return message


class OrderEmailService:
    def __init__(self, repository: OrderRepository, mail: MailService):
        self.repository = repository
        self.mail = mail

    def retry(self, user_id: int, code: str) -> None:
        with self.repository.session_factory() as db, db.begin():
            order = self.repository.find_for_user(db, user_id, code, lock=True)
            if not order:
                raise NotFoundError("order_not_found")
            email = self.repository.confirmation(db, order.id, lock=True)
            if order.payment_status != "PAID" or not email or email.status != "FAILED" or not email.recipient_email:
                raise ConflictError("email_not_retryable")
            email.status = "PENDING"

    def deliver(self, code: str) -> None:
        # Commit the claim before SMTP. No database lock is held during network I/O.
        with self.repository.session_factory() as db, db.begin():
            order = self.repository.paid_order(db, code)
            if not order:
                return
            order_id = order.id
            email = self.repository.confirmation(db, order_id, lock=True)
            if not email or email.status != "PENDING":
                return
            if not email.recipient_email:
                email.status, email.last_error = "FAILED", "NO_EMAIL"
                return
            try:
                message = confirmation_message(order, self.repository.list_items(db, order_id), email.recipient_email)
            except ValueError:
                email.status, email.last_error = "FAILED", "INVALID_MESSAGE"
                logger.warning("order_code={} email_error=INVALID_MESSAGE", code)
                return
            email.status = "SENDING"
            email.attempt_count += 1

        try:
            self.mail.send_message(message)
            error = None
        except (AppError, OSError, ValueError) as exc:
            error = exc.code if isinstance(exc, AppError) else "MAIL_DELIVERY_FAILED"
            logger.warning("order_code={} email_error={}", code, error)

        with self.repository.session_factory() as db, db.begin():
            email = self.repository.confirmation(db, order_id, lock=True)
            email.last_error = error
            email.status = "FAILED" if error else "SENT"
            if not error:
                email.sent_at = self.repository.database_time(db)
