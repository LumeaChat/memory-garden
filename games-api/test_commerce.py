import hashlib
import hmac
import json
import time
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy

import pytest
import stripe
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app import COOKIE, EconomySave, create_app, make_engine
from commerce import GAME_BUNDLES, WORLD_BUNDLES
from economy import blank
from test_accounts import ORIGIN, client, post, verify_player

SECRET = "local-fixture-signing-key"


class FakeCheckout:
    def __init__(self):
        self.sessions = {}

    def event(self, body, signature):
        return stripe.Webhook.construct_event(body, signature, SECRET).to_dict()

    def create(self, order, origin):
        session_id = "cs_test_" + order.id
        metadata = order.metadata_fields()
        self.sessions.setdefault(session_id, {
            "id":session_id, "object":"checkout.session", "livemode":False, "mode":"payment",
            "client_reference_id":order.id, "metadata":metadata, "currency":"gbp",
            "amount_subtotal":order.amount, "amount_total":order.amount, "status":"open", "payment_status":"unpaid",
            "payment_intent":None, "url":"https://checkout.stripe.com/c/pay/" + session_id,
            "line_items":{"has_more":False,"data":[{"quantity":1,"amount_total":order.amount,
                          "price":{"currency":"gbp","unit_amount":order.amount,"product":{"metadata":metadata}}}]},
        })
        return self.retrieve(session_id)

    def retrieve(self, session_id):
        return deepcopy(self.sessions[session_id])

    def expire(self, session_id):
        self.sessions[session_id]["status"] = "expired"

    def pay(self, order):
        session_id = "cs_test_" + order["id"]
        self.sessions[session_id].update(status="complete",payment_status="paid",
                                         payment_intent="pi_" + order["id"])
        return self.retrieve(session_id)


def signed_event(browser, obj, kind="checkout.session.completed", event_id="evt_test", live=False, signed=True, prefix=""):
    body = json.dumps({"id":event_id,"object":"event","type":kind,"livemode":live,"data":{"object":obj}}).encode()
    timestamp = int(time.time())
    signature = hmac.new(SECRET.encode(),str(timestamp).encode()+b"."+body,hashlib.sha256).hexdigest()
    return browser.post(prefix + "/commerce/webhook",content=body,
                        headers={"Stripe-Signature":f"t={timestamp},v1={signature if signed else '0'*64}"})


@pytest.fixture
def commerce_service(tmp_path):
    url = "sqlite:///" + str(tmp_path / "checkout.db")
    inbox, provider = [], FakeCheckout()
    app = create_app(url,ORIGIN,lambda *message: inbox.append(message),testing=True,checkout_provider=provider)
    return app, inbox, provider, make_engine(url, testing=True)


def checkout(browser, *games):
    return post(browser,"commerce/checkout",selection={"type":"games","games":list(games)})


def test_purchase_fulfillment_idempotency_and_isolation(commerce_service):
    app, inbox, provider, _ = commerce_service
    with client(app) as a, client(app) as b, TestClient(app,base_url=ORIGIN) as stripe_client:
        verify_player(a,inbox,"checkout-a@example.com")
        verify_player(b,inbox,"checkout-b@example.com")
        assert checkout(stripe_client,"memory").status_code == 403
        assert post(a,"commerce/checkout",selection={"type":"games","games":["memory"],"amount":1}).status_code == 422
        assert checkout(a,"memory","memory").status_code == 409
        order = checkout(a,"treasures","memory").json()["order"]
        assert order["amount"] == GAME_BUNDLES[2] == 299
        assert checkout(a,"memory","treasures").json()["order"]["id"] == order["id"]
        assert checkout(a,"memory").status_code == 409
        assert a.get("/commerce?checkout=success").json()["ownership"] == []
        unpaid = provider.retrieve("cs_test_" + order["id"])
        assert signed_event(stripe_client,unpaid,event_id="evt_unpaid").status_code == 200
        assert a.get("/commerce").json()["ownership"] == []
        paid = provider.pay(order)
        for override in ({"currency":"usd"},{"amount_total":1},{"client_reference_id":"wrong"},
                         {"metadata":{**paid["metadata"],"player":"wrong"}},{"livemode":True}):
            assert signed_event(stripe_client,{**paid,**override}).status_code == 400
        assert signed_event(stripe_client,paid,live=True).status_code == 400
        assert signed_event(stripe_client,paid,signed=False).status_code == 400
        assert stripe_client.post("/commerce/webhook",content=b"x"*(256*1024+1)).status_code == 413
        original = provider.sessions[paid["id"]]["line_items"]["data"][0]["price"]["product"]
        provider.sessions[paid["id"]]["line_items"]["data"][0]["price"]["product"] = {"metadata":{}}
        assert signed_event(stripe_client,paid).status_code == 400
        provider.sessions[paid["id"]]["line_items"]["data"][0]["price"]["product"] = original

        def deliver(index):
            with TestClient(app,base_url=ORIGIN) as webhook:
                return signed_event(webhook,paid,event_id=f"evt_parallel_{index%2}",
                                    kind="checkout.session.async_payment_succeeded").status_code

        with ThreadPoolExecutor(4) as pool:
            assert list(pool.map(deliver,range(8))) == [200]*8
        ownership = a.get("/commerce").json()["ownership"]
        assert {(item["game"],item["world"]) for item in ownership} == {("memory","life"),("treasures","life")}
        assert b.get("/commerce").json()["ownership"] == []
        assert checkout(a,"memory").status_code == 409
        assert signed_event(stripe_client,unpaid,kind="checkout.session.async_payment_failed",
                            event_id="evt_late_failure").status_code == 200
        assert a.get("/commerce").json()["orders"][0]["status"] == "fulfilled"
        refund = {"id":"ch_test","object":"charge","livemode":False,"payment_intent":paid["payment_intent"]}
        assert signed_event(stripe_client,refund,"charge.refunded","evt_refund").status_code == 200
        assert signed_event(stripe_client,refund,"charge.dispute.created","evt_dispute").status_code == 200
        assert a.get("/commerce").json()["orders"][0]["reviewEvents"] == ["charge.dispute.created","charge.refunded"]
        assert a.get("/commerce").json()["ownership"] == ownership
        with client(app) as fresh:
            assert post(fresh,"login",email="checkout-a@example.com",password="a local test password").status_code == 200
            assert fresh.get("/commerce").json()["ownership"] == ownership


def test_checkout_recovery_and_sanctuary_claims(commerce_service):
    app,inbox,provider,engine = commerce_service
    with client(app) as a, TestClient(app,base_url=ORIGIN) as stripe_client:
        verify_player(a,inbox,"owner@example.com")
        assert post(a,"commerce/claim",game="memory",world="moon",method="complimentary").status_code == 409
        order = checkout(a,"memory").json()["order"]
        assert order["amount"] == 199
        assert post(a,"commerce/cancel").json()["status"] == "cancelled"
        second = checkout(a,"memory").json()["order"]
        session_id = "cs_test_" + second["id"]
        provider.sessions[session_id]["status"] = "complete"
        failed = provider.retrieve(session_id)
        assert signed_event(stripe_client,failed,"checkout.session.async_payment_failed","evt_failed").status_code == 200
        third = checkout(a,"memory").json()["order"]
        session_id = "cs_test_" + third["id"]
        provider.expire(session_id)
        assert signed_event(stripe_client,provider.retrieve(session_id),"checkout.session.expired","evt_expired").status_code == 200
        fourth = checkout(a,"memory").json()["order"]
        assert fourth["id"] not in (order["id"],second["id"],third["id"])
        player = a.get("/commerce").json()["pending"]
        assert player["id"] == fourth["id"]
        assert post(a,"library",game="memory").status_code == 200
        before = a.get("/economy/memory").json()
        with Session(engine) as db:
            state = blank()
            state.update(completed=100, crystals=10)
            db.add(EconomySave(player_id=before["player"],game="memory",sanctuary="life",
                              revision=1,mutation="fixture",request_hash="fixture",state=state))
            db.commit()
        assert signed_event(stripe_client,provider.pay(fourth)).status_code == 200
        view = a.get("/economy/memory").json()
        assert view["data"]["completedThrough"] == 100
        assert view["limits"] == [500,0,0,0]
        for level, expected in [(500,422),(101,200)]:
            assert post(a,"economy/memory",player=view["player"],revision=view["revision"],
                        mutation="1"*36,data=view["data"],command={"type":"start","level":level,
                        "mode":"classic","replaces":None}).status_code == expected
        worlds = {"type":"sanctuaries","game":"memory","worlds":["tropical","forest"]}
        assert post(a,"commerce/checkout",selection=worlds).status_code == 409
        assert post(a,"commerce/claim",game="memory",world="moon",method="complimentary").status_code == 200
        assert a.get("/economy/memory").json()["ledger"]["crystals"] == 10
        assert post(a,"commerce/claim",game="memory",world="forest",method="complimentary").status_code == 409
        bundle = post(a,"commerce/checkout",selection=worlds).json()["order"]
        assert bundle["amount"] == WORLD_BUNDLES[2] == 149
        assert post(a,"commerce/cancel").status_code == 200
        for attempt in range(2):
            assert post(a,"commerce/claim",game="memory",world="forest",method="crystals").status_code == 200
        assert a.get("/economy/memory").json()["ledger"]["crystals"] == 0
        assert post(a,"commerce/claim",game="memory",world="tropical",method="crystals").status_code == 409
        single = post(a,"commerce/checkout",selection={**worlds,"worlds":["tropical"]}).json()["order"]
        assert single["amount"] == 99
        assert signed_event(stripe_client,provider.pay(single),event_id="evt_tropical").status_code == 200
        assert a.get("/economy/treasures").status_code == 403
        unowned = a.get("/commerce").json()["ownership"]
        assert {item["source"] for item in unowned} == {"checkout","crystals","complimentary"}


def test_operator_binds_uncertain_session_without_fulfilling(commerce_service):
    from commerce import Order
    from reconcile_checkout import reconcile

    app, inbox, provider, engine = commerce_service
    with client(app) as a, TestClient(app,base_url=ORIGIN) as webhook:
        verify_player(a,inbox,"recover-order@example.com")
        order = checkout(a,"treasures").json()["order"]
        paid = provider.pay(order)
        with Session(engine) as db:
            row = db.get(Order,order["id"])
            row.session_id = None
            row.status = "creating"
            db.commit()
        assert signed_event(webhook,paid).status_code == 503
        with Session(engine) as db:
            assert reconcile(db,provider,order["id"],paid["id"]) == "processing"
        assert a.get("/commerce").json()["ownership"] == []
        assert signed_event(webhook,paid).status_code == 200
        assert a.get("/commerce").json()["ownership"] == [
            {"game":"treasures","world":"life","source":"checkout"}]
