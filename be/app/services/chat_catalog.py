"""Resolve shopping follow-ups locally. Never forward raw conversation history to AI."""

import re

from app.schema.rag_schema import ChatProduct, ChatResponse
from app.services.rag_topics import normalize, topic_for


def product_line(product: ChatProduct) -> str:
    def money(amount: int) -> str:
        return f"{amount:,} ₫".replace(",", ".")

    size = f", cỡ {product.size}" if product.size else ""
    color = f", {product.color}" if product.color else ""
    original = f" (giá gốc {money(product.unit_price_minor)})" if product.discount_minor else ""
    return (f"{product.name} ({product.sku}{size}{color}): giá bán {money(product.final_price_minor)}"
            f"{original}, còn {product.available_quantity}.")


KINDS = {
    "địa hình": ("dia hinh", "leo nui", "mtb"),
    "thành phố": ("thanh pho", "di pho", "trong pho", "di lam", "di hoc"),
    "đường trường": ("duong truong", "xe dua"),
    "gravel": ("gravel",),
}
COLORS = ("đen", "đỏ", "xanh", "trắng", "vàng", "xám", "hồng", "cam", "bạc", "tím")
START = re.compile(r"\b(?:mua|tim|chon|goi y|tu van)(?: mot| chiec| cho minh)* xe\b")
REFERENCE = re.compile(r"\b(?:(?:xe|mau|loai|chiec|san pham) (?:do|nay|kia)|no|con khong|re hon)\b")

# Match complete amounts only. A range may share the last unit ("18 đến 20 triệu").
AMOUNT = r"(?:\d{1,3}(?:[., ]\d{3})+|\d{1,12}(?:[.,]\d{1,3})?)"
UNIT = r"(?:trieu|tr|dong|vnd|d|₫)"
BUDGET = re.compile(
    rf"(?<![\w.,-])(?:(tren|duoi|tu|toi thieu|toi da|khong qua|it nhat|hon)\s+)?"
    rf"(?:({AMOUNT})\s*({UNIT})?\s*(?:den|toi|[-–])\s*)?"
    rf"({AMOUNT})\s*({UNIT})(?!\w)"
)


def money(value: str, unit: str) -> int | None:
    if unit in ("trieu", "tr"):
        whole, _, fraction = value.replace(",", ".").partition(".")
        if whole.isdigit() and (not fraction or fraction.isdigit()):
            return int(whole) * 1_000_000 + int(fraction.ljust(6, "0"))
        return None
    return int(re.sub(r"[., ]", "", value))


def budget(text: str) -> dict[str, int]:
    # Inclusive lower bound and exclusive upper bound, in whole đồng.
    bounds = {}
    for match in BUDGET.finditer(text):
        prefix, start, first_unit, end, unit = match.groups()
        amount = money(end, unit)
        if amount is None:
            continue
        if start:
            minimum = money(start, first_unit or unit)
            if minimum is not None:
                return {"minimum": minimum, "below": amount + 1}
        elif prefix in ("tren", "hon", "tu", "toi thieu", "it nhat"):
            bounds["minimum"] = amount + int(prefix in ("tren", "hon"))
        elif prefix or not bounds:
            bounds["below"] = amount if prefix == "duoi" else amount + 1
    return bounds


def preferences(question):
    """Only use recognized shopping filters from previous questions."""
    raw = question.lower().strip(" .?!")
    text = normalize(raw)
    result = {}
    for kind, terms in KINDS.items():
        if any(re.search(rf"\b{term}\b", text) for term in terms):
            result["bike_kind"] = kind
            break
    sizes = set(re.findall(r"(?:^|\b(?:co|size)\s+)(xs|s|m|l|xl|xxl)\b", text))
    if len(sizes) == 1:
        result["size"] = sizes.pop()
    result.update(budget(text))
    for color in COLORS:
        # "mẫu đó" and "màu đỏ" are identical after accent removal.
        unaccented = color != "đỏ" and re.search(rf"\bmau {normalize(color)}\b", text)
        if raw == color or re.search(rf"\bmàu {color}\b", raw) or unaccented:
            result["color"] = color
            break
    return result


def reply(answer, products=()):
    return ChatResponse(answer=answer, products=list(products), sources=[])


def describe(products, city=False):
    if not products:
        return reply("Chưa tìm thấy sản phẩm phù hợp. Bạn muốn đổi cỡ, màu hoặc khoảng giá không?")
    lines = [product_line(p) for p in products]
    if city:
        option = next((p for p in products if p.available_quantity > 0
                       and "xe dap thanh pho" in normalize(p.name)), None)
        if option:
            lines.insert(0, f"Để đi trong phố, mình gợi ý {option.name} vì đây là dòng xe đạp thành phố.")
    if len(products) > 1 and len({p.slug for p in products}) == 1:
        lines.append("Bạn muốn chọn phiên bản nào? Bạn có thể gửi cỡ, màu hoặc mã SKU.")
    return reply("\n".join(lines), products)


SPEC_FIELDS = {
    "frame_material": ("Khung", r"(?<!size )(?<!co )\bkhung\b"),
    "brake_type": ("Phanh", r"\b(?:phanh|thang dia|loai thang)\b"),
    "gear_count": ("Số tốc độ", r"\b(?:toc do|bao nhieu so|may so|so cap)\b"),
    "wheel_size_inches": ("Cỡ bánh (inch)", r"\b(?:co banh|banh xe|duong kinh banh|inch)\b"),
}


def spec_reply(repo, question, text, history, topic, limit, current):
    """Use the catalog's structured facts once per model, even for multiple colors."""
    fields = [key for key, (_, pattern) in SPEC_FIELDS.items() if re.search(pattern, text)]
    if "thong so" in text or "cau hinh" in text:
        fields = list(SPEC_FIELDS)
    if not fields:
        return None
    constraints = {key: val for key, val in current.items() if key != "bike_kind"}
    products = repo.mentioned_variants(question, limit, **constraints)
    if not products and history and history[-1].variant_ids and REFERENCE.search(text):
        products = repo.mentioned_variants("", limit, variant_ids=history[-1].variant_ids, **constraints)
    if not products:
        return None
    names = {p.slug: p.name for p in products}
    facts = repo.bicycle_specs(list(names))
    if not facts:
        # Accessory names such as "Đĩa phanh" are not bicycle spec requests.
        return None
    lines = []
    for slug, name in names.items():
        if slug not in facts:
            continue
        specs = facts.get(slug)
        details = []
        for key in fields:
            value = getattr(specs, key, None)
            details.append(f"{SPEC_FIELDS[key][0]}: {value or 'chưa có dữ liệu'}")
        lines.append(f"{name} — " + ", ".join(details) + ".")
    if topic in ("price", "stock"):
        lines.extend(product_line(p) for p in products)
    return reply("\n".join(lines), products)


def catalog_reply(repo, question, history, topic, limit):
    text = normalize(question).strip(" .?!")
    current = preferences(question)
    specs = spec_reply(repo, question, text, history, topic, limit, current)
    if specs is not None:
        return specs
    lookup = topic in ("price", "stock")
    start = START.search(text)
    follow = REFERENCE.search(text)
    if not (lookup or start or follow or current or history or re.search(r"\bcg-[\w-]+", text)):
        return None

    filters = {}
    ids = []
    shopping = pending = False
    for turn in reversed(history):
        previous = normalize(turn.question).strip(" .?!")
        intent = topic_for(turn.question)
        if intent not in ("general", "catalog", "price", "stock"):
            break
        values = preferences(turn.question)
        if not (turn.variant_ids or values or START.search(previous) or REFERENCE.search(previous)
                or intent in ("price", "stock")):
            break
        if filters.keys() & {"minimum", "below"}:
            values.pop("minimum", None)
            values.pop("below", None)
        filters = {**values, **filters}
        if not ids and turn.variant_ids:
            ids = turn.variant_ids
        if START.search(previous) or (values.get("bike_kind") and "xe" in previous and not turn.variant_ids):
            shopping = True
            break
        if intent in ("price", "stock") and not turn.variant_ids:
            pending = True
            break

    if start:
        filters, ids = {}, []
    new_budget = bool(current.keys() & {"minimum", "below"})
    if new_budget:
        filters.pop("minimum", None)
        filters.pop("below", None)
    filters.update(current)
    kind = filters.pop("bike_kind", None)
    named = repo.mentioned_variants(question, limit)
    if named:
        # Explicit model names take precedence over references to earlier cards.
        constraints = filters if pending else {k: v for k, v in current.items() if k != "bike_kind"}
        if constraints:
            named = repo.mentioned_variants(question, limit, **constraints)
        return describe(named, current.get("bike_kind") == "thành phố")

    if re.search(r"\bcg-[\w-]+", text):
        return reply("Mình chưa tìm thấy mã này. Bạn kiểm tra lại SKU hoặc gửi tên sản phẩm nhé.")
    if (lookup or pending) and not follow:
        # Only suggest possible matches. A partial model name is not an exact selection.
        terms = [w for w in re.findall(r"[a-z]{4,}", text) if w not in {
            "hang", "minh", "tien", "nhieu", "giup", "muon", "trong", "khong", "trieu",
            "duoi", "size", "phien", "thanh", "pham", "chiec", "hinh", "cong", "duong",
        }]
        if terms and not current:
            options = repo.mentioned_variants("", limit, keywords=terms[:5])
            if options:
                names = ", ".join(dict.fromkeys(p.name for p in options))
                return reply(f"Bạn đang hỏi {names} phải không? Hãy chọn tên hoặc SKU.", options)
    short_lookup = re.fullmatch(r"(?:gia|ton kho|con hang)(?: bao nhieu| sao| khong| thi sao| the nao| vay)*", text)
    confirmed = text in {"dung", "dung roi", "vang", "phai", "phai roi", "ok"}
    if ids and (follow or current or short_lookup or confirmed) and not start:
        previous_cards = repo.mentioned_variants("", 12, variant_ids=ids)
        if not previous_cards:
            return reply("Mẫu trước không còn được bán. Bạn muốn tìm xe nào khác?")
        if "re hon" in text:
            if len(previous_cards) != 1:
                return reply("Bạn muốn tìm xe rẻ hơn mẫu nào? Hãy chọn mã SKU.", previous_cards)
            anchor = previous_cards[0]
            filters["below"] = min(filters.get("below", anchor.final_price_minor), anchor.final_price_minor)
            if anchor.size and "size" not in current:
                filters["size"] = anchor.size
            return describe(repo.mentioned_variants("", limit, similar_to=anchor.variant_id, **filters))
        if "bike_kind" not in current:
            if "size" in current or "color" in current or (new_budget and not shopping):
                slugs = [p.slug for p in previous_cards]
                return describe(repo.mentioned_variants("", limit, slugs=slugs, **filters))
            if len(previous_cards) > 1 and (follow or confirmed):
                return reply("Bạn đang hỏi mẫu nào trong các lựa chọn này? Hãy gửi mã SKU.", previous_cards)
            if not new_budget:
                return describe(previous_cards)

    if start or (shopping and current) or (kind and (lookup or "xe" in text or ids) and current):
        if not kind:
            return reply("Bạn muốn đi trong phố, đi địa hình hay đạp xe đường trường?")
        if not filters.keys() & {"minimum", "below"}:
            return reply("Ngân sách mua xe của bạn khoảng bao nhiêu triệu đồng?")
        if "size" not in filters:
            return reply("Bạn muốn tìm xe cỡ nào, ví dụ S, M hay L?")
        return describe(repo.mentioned_variants("", limit, bike_kind=kind, **filters))
    if shopping and not ids and not current and not lookup and len(text.split()) < 5:
        return reply("Mình chưa hiểu rõ. Bạn có thể nói rõ loại xe, ngân sách hoặc cỡ xe bạn muốn không?")
    if lookup or pending or follow:
        return reply("Bạn muốn xem giá hoặc tồn kho của sản phẩm nào? Hãy gửi tên hoặc SKU.")
    return None
