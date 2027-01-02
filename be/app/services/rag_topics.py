import re
import unicodedata

from app.core.exceptions_handler import ValidationError


def normalize(value: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", value.casefold().replace("đ", "d"))
                   if not unicodedata.combining(c))


INTENTS = {
    "restock": ("nhập hàng", "nhập thêm", "bổ sung hàng", "nhập kho"),
    "ranking": ("bán chạy", "top sku", "top sản phẩm"),
    "sales": ("doanh thu", "doanh số", "xu hướng bán", "đơn đã bán"),
    "vip": ("vip", "hạng thành viên", "điểm tích lũy"),
    "order": ("đơn hàng", "đơn của", "mã đơn", "đơn mua", "đơn của tôi"),
    "policy": ("bảo hành", "đổi trả", "giao hàng", "vận chuyển", "chính sách", "thanh toán"),
    "stock": ("tồn kho", "còn hàng", "còn bao nhiêu", "hết hàng"),
    "price": ("giá", "bao nhiêu tiền", "bao tiền"),
    "catalog": ("xe đạp", "phụ kiện", "kích thước", "thông số", "gợi ý", "tư vấn"),
}
PUBLIC_TERMS = ("địa hình", "đường phố", "đường trường", "đi học", "trẻ em", "người lớn",
                "leo núi", "mũ bảo hiểm", "phanh", "khung", "carbon", "nhôm", "bánh xe",
                "trả góp", "đi làm", "mới bắt đầu", "miễn phí", "bao lâu", "thủ tục",
                "số tốc độ", "tốc độ", "bộ truyền động", "cỡ bánh", "vật liệu khung")


def matches(text, term):
    return re.search(r"(?<!\w)" + re.escape(normalize(term)) + r"(?!\w)", text) is not None


def topic_for(question):
    normalized = normalize(question)
    for topic, terms in INTENTS.items():
        if any(matches(normalized, term) for term in terms):
            return topic
    return "general"


def public_query(question, products):
    """Only public vocabulary and confirmed catalogue identities leave the server."""
    normalized = normalize(question)
    terms = [term for term in (*PUBLIC_TERMS, *sum(INTENTS.values(), ())) if matches(normalized, term)]
    terms.extend(p.name for p in products)
    terms.extend(p.sku for p in products if matches(normalized, p.sku))
    return ", ".join(dict.fromkeys(terms)) or "Thông tin chung về cửa hàng xe đạp"


def check_public_document(value):
    # Admin-managed public knowledge must not contain customer/contact records.
    if re.search(r"[\w.+-]+@[\w.-]+\.\w+|(?<!\d)(?:\+?84|0)[\s().-]*(?:\d[\s().-]*){8,10}(?!\d)"
                 r"|\b\d{12,19}\b", value) or re.search(
        r"\b(ho ten|nguoi nhan|dia chi nha|ten khach hang|cccd|so tai khoan)\s*[:=]", normalize(value)
    ):
        raise ValidationError("Tài liệu công khai chứa thông tin cá nhân. Hãy ẩn dữ liệu trước khi nạp.")
