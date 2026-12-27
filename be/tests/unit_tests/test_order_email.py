from app.model.order import Order
from app.model.order_item import OrderItem
from app.services.order_email_service import confirmation_message


def test_receipt_uses_snapshots_and_escapes_html():
    order = Order(order_code="CG-26122026-K7M3QX", recipient_name="Minh <An>",
                  subtotal_minor=300000, discount_minor=0, shipping_fee_minor=60000, total_minor=360000)
    item = OrderItem(product_name_at_purchase="Áo & mũ <script>", size_at_purchase="M",
                     quantity=2, unit_price_minor=150000)
    message = confirmation_message(order, [item], "buyer@example.com")
    html = message.get_body(preferencelist=("html",)).get_content()
    assert "Minh &lt;An&gt;" in html and "Áo &amp; mũ &lt;script&gt;" in html
    assert "Giảm giá" not in html and "360.000 ₫" in html
    assert "300.000 ₫" in html and "60.000 ₫" in html and "white-space:nowrap" in html
    assert "Áo & mũ <script> (M) × 2" in message.get_body(preferencelist=("plain",)).get_content()


def test_receipt_includes_discount_and_multiple_items():
    order = Order(order_code="CG-27122026-M7Q2RX", recipient_name="Minh Anh",
                  subtotal_minor=4800000, discount_minor=450000, shipping_fee_minor=60000, total_minor=4410000)
    items = [
        OrderItem(product_name_at_purchase="Xe đạp địa hình Trail X1 khung nhôm đường dài",
                  size_at_purchase="M", color_at_purchase="Đen", quantity=1, unit_price_minor=4500000),
        OrderItem(product_name_at_purchase="Mũ bảo hiểm Trail Aero", quantity=1, unit_price_minor=300000),
    ]
    message = confirmation_message(order, items, "buyer@example.com")
    html = message.get_body(preferencelist=("html",)).get_content()
    plain = message.get_body(preferencelist=("plain",)).get_content()
    assert "Giảm giá" in html and "−450.000 ₫" in html and "4.410.000 ₫" in html
    assert "(M · Đen) × 1" in plain and "Mũ bảo hiểm Trail Aero × 1: 300.000 ₫" in plain
