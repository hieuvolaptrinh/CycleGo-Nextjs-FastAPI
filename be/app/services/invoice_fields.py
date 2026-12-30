"""Đọc các trường có nhãn ngay trên máy chủ để giữ dữ liệu hóa đơn nội bộ."""
import re
from datetime import datetime

from app.schema.response.scanbill_response import ScanBillResponse


def extract_invoice_fields(text):
    fields = ScanBillResponse()
    for line in text.splitlines():
        label, sep, value = line.partition(":")
        if not sep:
            continue
        label, value = label.strip().casefold(), value.strip()
        if label in ("cửa hàng", "merchant", "merchant_name"):
            fields.merchant_name = value
        elif label in ("loại hóa đơn", "category_bill"):
            fields.category_bill = value
        elif label in ("tổng cộng", "thành tiền", "total", "total_price", "thuế", "tax"):
            amount = re.fullmatch(r"([0-9]+(?:[., ][0-9]{3})*)\s*(?:đ|đồng|vnd)?", value, re.I)
            if amount:
                field = "tax" if label in ("thuế", "tax") else "total_price"
                setattr(fields, field, float(re.sub(r"\D", "", amount[1])))
        elif label in ("ngày", "ngày lập", "create_date", "date"):
            for format_ in ("%d/%m/%Y", "%Y-%m-%d"):
                try:
                    fields.create_date = datetime.strptime(value, format_).date().isoformat()
                    break
                except ValueError:
                    continue
    return fields
