"""Run from the repo root with Playwright and a Next build pointing at 127.0.0.1:8900."""

import json
import os
import subprocess
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import parse_qs, urlsplit
from urllib.request import urlopen
from time import sleep

from playwright.sync_api import expect, sync_playwright


class ProductAPI(BaseHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path)
        query = parse_qs(path.query)
        if self.server.failed:
            self.send_error(500)
            return
        if path.path == "/api/v1/products":
            items = [] if self.server.empty or query.get("q") else [{
                "id": 1, "slug": "qa-bike", "name": "QA Bike", "product_type": "bicycle",
                "category": {"name": "Trail"}, "min_price_minor": 4500000,
                "max_price_minor": 4500000, "matched_variant_id": 9,
                "in_stock": False, "matching_in_stock": False,
            }]
            data = {"items": items, "page": 1, "page_size": 12, "total": len(items)}
        elif path.path == "/api/v1/products/qa-bike" and query.get("variant_id") == ["9"]:
            data = {
                "name": "QA Bike", "category": {"name": "Trail"}, "image_urls": [],
                "selected_variant_id": 9, "variants": [{
                    "id": 9, "sku": "QA-L", "unit_price_minor": 4500000,
                    "size": "L", "color": "Red", "available_quantity": 0, "image_urls": [],
                }],
            }
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps({"success": True, "data": data}).encode())


def check(page, api):
    api.empty = True
    page.goto("/products")
    results = page.get_by_role("region", name="Kết quả")
    expect(results.get_by_text("Chưa có sản phẩm", exact=True)).to_be_visible()
    api.empty = False
    results.get_by_role("link", name="Thử lại").click()
    expect(results.get_by_text("1 sản phẩm", exact=True)).to_be_visible()
    api.failed = True
    page.goto("/products/qa-bike?variant_id=9")
    retry = page.get_by_role("link", name="Thử lại")
    expect(retry).to_be_visible()
    api.failed = False
    retry.click()
    detail = page.get_by_role("main")
    expect(detail.get_by_text("Mã sản phẩm: QA-L")).to_be_visible()
    expect(detail.get_by_text("Hết hàng", exact=True)).to_be_visible()
    expect(detail.get_by_text("Xem phiên bản còn hàng")).to_have_count(0)
    page.get_by_role("link", name="Về danh mục", exact=True).click()
    expect(results.get_by_text("1 sản phẩm", exact=True)).to_be_visible()
    page.goto("/products?q=missing")
    expect(results.get_by_text("Không tìm thấy sản phẩm")).to_be_visible()
    results.get_by_role("link", name="Xóa bộ lọc").click()
    expect(page.get_by_role("link", name="QA Bike", exact=True)).to_be_visible()
    expect(page.get_by_role("searchbox", name="Tên sản phẩm")).to_have_value("")


if __name__ == "__main__":
    base = "http://127.0.0.1:3338"
    with ThreadingHTTPServer(("127.0.0.1", 8900), ProductAPI) as api:
        api.failed = False
        api.empty = False
        Thread(target=api.serve_forever, daemon=True).start()
        app = subprocess.Popen(
            ["node", "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3338"],
            cwd="fe", env=dict(os.environ, NEXT_PUBLIC_API_URL="http://127.0.0.1:8900"),
        )
        try:
            for attempt in range(30):
                if app.poll() is not None:
                    raise RuntimeError("Next.js stopped before the test")
                try:
                    with urlopen(base + "/products", timeout=3):
                        break
                except OSError:
                    if attempt == 29:
                        raise
                    sleep(0.3)
            with sync_playwright() as pw:
                browser = pw.chromium.launch(channel="msedge")
                for w, h in [(390, 844), (1366, 900)]:
                    page = browser.new_page(base_url=base, viewport={"width": w, "height": h})
                    check(page, api)
                    page.close()
                    print(f"PASS {w}x{h}")
                browser.close()
        finally:
            app.terminate()
            app.wait()
            api.shutdown()
