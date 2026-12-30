"""Run MC11 against local FastAPI/PostgreSQL and a built Next.js frontend.

Requires a disposable DB named cyclego_order_handoff_test on a loopback host.
Email and the Stripe checkout SDK are simulated. No real payment is made.
Set MC_PLAYWRIGHT_MODULE to an installed playwright-core/index.mjs.
"""
import json
import os
from pathlib import Path
import subprocess
import sys
import threading
import time
from types import SimpleNamespace
from unittest.mock import Mock

# Launch from be so project imports resolve without installing the application.
sys.path.insert(0, str(Path.cwd()))
import pytest
import uvicorn
from fastapi.testclient import TestClient
from sqlalchemy import select
from app.core.config import configs
from app.main import app, db
from app.model.inventory import Inventory
from app.model.order import Order
from app.model.payment import Payment
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant
from app.model.promotion import Promotion
from app.model.user_address import UserAddress
from tests.conftest import reset_db, mail_outbox
from tests.integration_tests.test_checkout_order_api import seed_checkout, checkout, register
from tests.integration_tests.test_checkout_promotions import add_helmet, offer
from tests.integration_tests.test_payment_webhook import send, SECRET

qa_dir = Path(os.environ.get("MC_OUTPUT", "../docs/handoff/mc11/screenshots")).resolve()
qa_dir.mkdir(parents=True, exist_ok=True)
assert configs.DB_NAME == "cyclego_order_handoff_test", "Dedicated test DB required"
assert configs.DB_HOST in ("127.0.0.1", "localhost"), "Local DB required"
assert os.environ["NEXT_PUBLIC_API_URL"] == "http://127.0.0.1:8899"
reset_db()
with pytest.MonkeyPatch.context() as mp:
    mailbox = mail_outbox.__wrapped__(mp)
    mp.setattr(configs, "SHIPPING_STANDARD_FEE_MINOR", 60_000)
    mp.setattr(configs, "STRIPE_SECRET_KEY", "sk_test_fixture")
    mp.setattr(configs, "STRIPE_WEBHOOK_SECRET", SECRET)
    mp.setattr(configs, "STRIPE_SUCCESS_URL", "http://127.0.0.1:3899/account/orders?order_code={order_code}")
    mp.setattr(configs, "STRIPE_CANCEL_URL", "http://127.0.0.1:3899/account/orders/{order_code}?cancelled=1")
    mp.setattr("stripe.checkout.Session.create", Mock(return_value=SimpleNamespace(
        id="cs_test", url="https://checkout.stripe.com/c/pay/cs_test",
    )))
    def retrieve_checkout(session_id, **kwargs):
        with db.session() as session:
            order = session.scalar(select(Order).join(Payment, Payment.order_id == Order.id)
                .where(Payment.external_session_id == session_id))
            return SimpleNamespace(id=session_id, status="open", payment_status="unpaid",
                client_reference_id=order.order_code, amount_total=order.total_minor, currency="vnd")
    mp.setattr("stripe.checkout.Session.retrieve", retrieve_checkout)
    with TestClient(app) as client:
        seed = seed_checkout(client, mailbox, on_hand=10)
        add_helmet(seed)
        register(client, "another-buyer@example.com", mailbox)
        with db.session() as session, session.begin():
            address = session.get(UserAddress, seed["address_id"])
            address.city = "Ho Chi Minh City"
            address.address_text = "1 Nguyen Hue, Quan 1"
            bike = session.get(ProductVariant, seed["variant_id"])
            helmet = session.scalar(select(ProductVariant).where(ProductVariant.sku == "PROMO-HELMET"))
            session.add_all([
                ProductImage(product_id=bike.product_id, url="/images/cyclego/road.webp"),
                ProductImage(product_id=bike.product_id, variant_id=bike.id, url="/images/cyclego/trail.webp"),
                ProductImage(product_id=helmet.product_id, variant_id=helmet.id, url="/missing-bs11-image.webp"),
            ])
        response = checkout(client, seed, checkout_key="no-promotion")
        assert response.status_code == 200, response.text
        plain = response.json()["data"]
        assert not plain["discounts"] and plain["discount_minor"] == 0
        assert client.post(f"/api/v1/orders/{plain['order_code']}/cancel", headers=seed["headers"]).status_code == 200
        promotion_id = offer(seed)
        with db.session() as session, session.begin():
            session.get(Promotion, promotion_id).name = "Ưu đãi xe đạp 10%"

        server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=8899, log_level="error"))
        worker = threading.Thread(target=server.run, daemon=True)
        worker.start()
        for _ in range(100):
            if server.started:
                break
            time.sleep(.05)
        assert server.started, "Local FastAPI did not start"
        env = {k: v for k, v in os.environ.items() if k not in ("DB_PASSWORD", "SECRET_KEY")}
        env["NEXT_TELEMETRY_DISABLED"] = "1"
        env["AUTH_APP_ORIGIN"] = "http://127.0.0.1:3899"
        env["MC_OUTPUT"] = str(qa_dir)
        script = Path(os.environ.get("MC_BROWSER_SCRIPT", "../fe/scripts/verify-order-handoff.mjs")).resolve()
        process = None
        try:
            process = subprocess.Popen(["node", str(script)], cwd="../fe", env=env,
                stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf-8")
            process.stdin.write(json.dumps({"plain": plain["order_code"], "variant": seed["variant_id"]}) + "\n")
            process.stdin.flush()
            settled = []
            for line in process.stdout:
                if line.startswith("MC11_SETTLE "):
                    code = line.strip().split(" ", 1)[1]
                    with db.session() as session:
                        order = session.scalar(select(Order).where(Order.order_code == code))
                        assert order and order.user_id == seed["buyer_id"]
                        assert order.total_minor == 3_060_000
                        order_id, total = order.id, order.total_minor
                    for _ in range(2):
                        response = send(client, event_id="evt_order_handoff",
                            client_reference_id=code, metadata={"order_code": code}, amount_total=total)
                        assert response.status_code == 200
                    with db.session() as session, session.begin():
                        order = session.get(Order, order_id)
                        assert order.status == "PAID"
                        assert session.get(Inventory, seed["variant_id"]).on_hand == 8
                        session.get(Promotion, promotion_id).name = "Changed after purchase"
                        session.get(Promotion, promotion_id).is_active = False
                    assert client.get("/api/v1/cart", headers=seed["headers"]).json()["data"]["items"] == []
                    settled.append(code)
                    process.stdin.write("settled\n")
                    process.stdin.flush()
                else:
                    print(line.rstrip(), flush=True)
            result = process.wait(timeout=10)
            assert result == 0 and len(settled) == 1, "Browser verification failed"
            print("Verified signed local webhook twice, one stock deduction, empty cart, preserved discount snapshot.")
        finally:
            if process and process.poll() is None:
                process.terminate()
                process.wait(timeout=10)
            server.should_exit = True
            worker.join(timeout=10)
