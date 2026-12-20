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
from stripe_checkout import checkout_url
from legal import SUPPLY_VERSION, TERMS_VERSION
from test_accounts import ORIGIN, TEST_ADDRESS, client, post, verify_player

SECRET = "local-fixture-signing-key"
CONSENT = {"version": SUPPLY_VERSION, "terms_version": TERMS_VERSION,
           "immediate_supply": True, "acknowledge_loss": True}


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
    app = create_app(url,ORIGIN,lambda *message: inbox.append(message),testing=True,checkout_provider=provider,legal_address=TEST_ADDRESS)
    return app, inbox, provider, make_engine(url, testing=True)


def checkout(browser, *games):
    return post(browser,"commerce/checkout",consent=CONSENT,selection={"type":"games","games":list(games)})


def test_purchase_fulfillment_idempotency_and_isolation(commerce_service):
    app, inbox, provider, _ = commerce_service
    with client(app) as a, client(app) as b, TestClient(app,base_url=ORIGIN) as stripe_client:
        verify_player(a,inbox,"checkout-a@example.com")
        verify_player(b,inbox,"checkout-b@example.com")
        assert checkout(stripe_client,"memory").status_code == 403
        assert post(a,"commerce/checkout",selection={"type":"games","games":["memory"],"amount":1}).status_code == 422
        assert checkout(a,"memory","memory").status_code == 409
        order = checkout(a,"treasures","memory").json()["order"]
        assert order["amount"] == GAME_BUNDLES[2] == 499
        assert checkout(a,"memory","treasures").json()["order"]["id"] == order["id"]
        assert checkout(a,"memory").status_code == 409
        assert a.get("/commerce?checkout=success").json()["ownership"] == []
        unpaid = provider.retrieve("cs_test_" + order["id"])
        assert signed_event(stripe_client,unpaid,event_id="evt_unpaid").status_code == 200
        assert a.get("/commerce").json()["ownership"] == []
        paid = provider.pay(order)
        for override in ({"currency":"usd"},{"amount_total":1},{"client_reference_id":"wrong"},
                         {"metadata":{**paid["metadata"],"player":"wrong"}},{"livemode":True},
                         {"payment_intent":"pi_different"},{"payment_intent":None}):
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
        assert order["amount"] == 299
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
        assert post(a,"commerce/checkout",consent=CONSENT,selection=worlds).status_code == 409
        assert post(a,"commerce/claim",game="memory",world="moon",method="complimentary").status_code == 200
        assert a.get("/economy/memory").json()["ledger"]["crystals"] == 10
        assert post(a,"commerce/claim",game="memory",world="forest",method="complimentary").status_code == 409
        bundle = post(a,"commerce/checkout",consent=CONSENT,selection=worlds).json()["order"]
        assert bundle["amount"] == WORLD_BUNDLES[2] == 149
        assert post(a,"commerce/cancel").status_code == 200
        for attempt in range(2):
            assert post(a,"commerce/claim",game="memory",world="forest",method="crystals").status_code == 200
        assert a.get("/economy/memory").json()["ledger"]["crystals"] == 0
        assert post(a,"commerce/claim",game="memory",world="tropical",method="crystals").status_code == 409
        single = post(a,"commerce/checkout",consent=CONSENT,selection={**worlds,"worlds":["tropical"]}).json()["order"]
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


def test_consent_snapshot_receipt_access_and_single_email(commerce_service):
    from sqlalchemy import select
    from commerce import SupplyConsent
    from legal import ACKNOWLEDGEMENT_TEXT, SUPPLY_TEXT

    app, inbox, provider, engine = commerce_service
    with client(app) as buyer, client(app) as other, TestClient(app, base_url=ORIGIN) as webhook:
        verify_player(buyer, inbox, "receipt@example.com")
        verify_player(other, inbox, "other@example.com")
        selection = {"type":"games", "games":["memory"]}
        assert post(buyer, "commerce/checkout", selection=selection).status_code == 422
        for field in ("immediate_supply", "acknowledge_loss"):
            denied = post(buyer, "commerce/checkout", selection=selection, consent={**CONSENT, field:False})
            assert denied.status_code == 422
        assert post(buyer, "commerce/checkout", selection=selection,
                    consent={**CONSENT, "version":"outdated"}).status_code == 409
        assert not provider.sessions
        order = checkout(buyer, "memory").json()["order"]
        path = "/commerce/confirmation/" + order["id"]
        assert buyer.get(path).status_code == 404
        assert post(buyer, "commerce/checkout", selection=selection).json()["order"]["id"] == order["id"]
        with Session(engine) as db:
            consent = db.scalars(select(SupplyConsent)).one()
            assert consent.terms["supplyText"] == SUPPLY_TEXT
            assert consent.terms["acknowledgementText"] == ACKNOWLEDGEMENT_TEXT
            assert consent.confirmation is None
            receipt_time = consent.accepted_at
        paid = provider.pay(order)
        assert signed_event(webhook, paid).status_code == 200
        assert signed_event(webhook, paid).status_code == 200
        receipt = buyer.get(path)
        assert receipt.status_code == 200
        assert receipt.headers["content-disposition"].startswith("attachment;")
        assert "£2.99" in receipt.text and SUPPLY_TEXT in receipt.text and ACKNOWLEDGEMENT_TEXT in receipt.text
        assert TEST_ADDRESS in receipt.text and "support@lumealuminaries.com" in receipt.text
        assert receipt.text.startswith("Thank you for choosing Mystic Games!")
        assert receipt.text.index("Memory Gardens upgrade") < receipt.text.index("Order and contract details")
        assert receipt.text.index("£2.99") < receipt.text.index(TEST_ADDRESS)
        for field in (TEST_ADDRESS, "support@lumealuminaries.com", SUPPLY_TEXT, ACKNOWLEDGEMENT_TEXT,
                      TERMS_VERSION, SUPPLY_VERSION, order["id"], "Digital content supplied:", "Trader:"):
            assert receipt.text.count(field) == 1
        assert buyer.get(path).text == receipt.text
        assert other.get(path).status_code == 404
        assert other.get("/commerce").json()["orders"] == []
        assert buyer.get("/commerce").json()["orders"][0]["confirmation"] is True
        assert [mail[2] for mail in inbox if mail[1] == "purchase"] == [receipt.text]
        with Session(engine) as db:
            consent = db.get(SupplyConsent, order["id"])
            assert consent.accepted_at == receipt_time and consent.emailed_at is not None


def test_checkout_closed_without_business_address(commerce_service):
    _, inbox, provider, engine = commerce_service
    url = str(engine.url)
    ready = create_app(url, ORIGIN, lambda *message: inbox.append(message), testing=True,
                       checkout_provider=provider, legal_address=TEST_ADDRESS)
    blocked = create_app(url, ORIGIN, lambda *message: inbox.append(message), testing=True,
                         checkout_provider=provider, legal_address="")
    with client(ready) as buyer, client(blocked) as closed:
        verify_player(buyer, inbox, "configuration@example.com")
        closed.cookies.set(COOKIE, buyer.cookies[COOKIE])
        assert closed.get("/commerce").json()["checkout"] is False
        assert checkout(closed, "memory").status_code == 503
        assert not provider.sessions


def test_receipt_delivery_failure_can_retry_without_fulfilling_twice(tmp_path):
    url = "sqlite:///" + str(tmp_path / "receipt-retry.db")
    provider, inbox = FakeCheckout(), []
    failed_once = False

    def mail(*message):
        nonlocal failed_once
        if message[1] == "purchase" and not failed_once:
            failed_once = True
            raise RuntimeError("local mail fixture failure")
        inbox.append(message)

    app = create_app(url, ORIGIN, mail, testing=True, checkout_provider=provider,
                     legal_address=TEST_ADDRESS)
    with client(app) as buyer, TestClient(app, base_url=ORIGIN) as webhook:
        verify_player(buyer, inbox, "receipt-retry@example.com")
        order = checkout(buyer, "memory").json()["order"]
        paid = provider.pay(order)
        assert signed_event(webhook, paid).status_code == 503
        assert buyer.get("/commerce/confirmation/" + order["id"]).status_code == 200
        assert signed_event(webhook, paid).status_code == 200
        assert signed_event(webhook, paid).status_code == 200
        assert len(buyer.get("/commerce").json()["ownership"]) == 1
        assert [mail[1] for mail in inbox] == ["verify", "purchase"]


def test_paid_order_without_consent_requires_operator_review(commerce_service):
    from commerce import SupplyConsent

    app, inbox, provider, engine = commerce_service
    with client(app) as buyer, TestClient(app, base_url=ORIGIN) as webhook:
        verify_player(buyer, inbox, "legacy-checkout@example.com")
        order = checkout(buyer, "memory").json()["order"]
        with Session(engine) as db:
            db.delete(db.get(SupplyConsent, order["id"]))
            db.commit()
        paid = provider.pay(order)
        for event_id in ("evt_legacy", "evt_legacy", "evt_legacy_retry"):
            assert signed_event(webhook, paid, event_id=event_id).status_code == 200
        history = buyer.get("/commerce").json()
        assert history["pending"]["status"] == "review"
        assert not history["ownership"]
        assert buyer.get("/commerce/confirmation/" + order["id"]).status_code == 404
        assert [mail[1] for mail in inbox] == ["verify"]

def test_hosted_checkout_destinations():
    session = "cs_test_fixture"
    for route in ("g", "c"):
        url = f"https://checkout.stripe.com/{route}/pay/{session}#fixture"
        assert checkout_url(url, session)
        assert not checkout_url(url, "cs_test_other")
    for value in (None, "", "http://checkout.stripe.com/g/pay/", "https://checkout.stripe.com.evil.test/g/pay/",
                  "https://checkout.stripe.com@evil.test/g/pay/", "https://checkout.stripe.com/g/other/",
                  "https://checkout.stripe.com/g/pay/../", "https://checkout.stripe.com:443/g/pay/"):
        assert not checkout_url(value + session if value else value, session)


def test_open_hosted_checkout_resumes_without_new_order(commerce_service, monkeypatch):
    app, inbox, provider, _ = commerce_service
    retrieve = provider.retrieve

    def hosted(session_id):
        result = retrieve(session_id)
        result["url"] = result["url"].replace("/c/pay/", "/g/pay/") + "#fixture"
        return result

    monkeypatch.setattr(provider, "retrieve", hosted)
    with client(app) as buyer:
        verify_player(buyer, inbox, "hosted@example.com")
        first = checkout(buyer, "memory").json()
        assert first["order"]["status"] == "open"
        assert first["url"] == "https://checkout.stripe.com/g/pay/cs_test_" + first["order"]["id"] + "#fixture"
        selection = {"type":"games", "games":["memory"]}
        resumed = post(buyer, "commerce/checkout", selection=selection, consent=None).json()
        assert resumed == first
        assert len(provider.sessions) == 1
        assert not buyer.get("/commerce").json()["ownership"]
        monkeypatch.setattr(provider, "retrieve", lambda sid: {**retrieve(sid), "url":None})
        missing = post(buyer, "commerce/checkout", selection=selection, consent=None).json()
        assert missing == {"order":first["order"], "url":None}


def test_launch_game_prices_and_preserved_tiers():
    from commerce import Games, quote

    single = [quote(Games(type="games", games=[game]), {})[1] for game in ("memory", "treasures")]
    bundle = quote(Games(type="games", games=["memory", "treasures"]), {})[1]
    assert single == [299, 299]
    assert bundle == 499 < sum(single)
    assert GAME_BUNDLES == {2:499, 3:499, 4:599, 5:799, 6:899}
    assert WORLD_BUNDLES == {2:149, 3:199, 4:249, 5:299}


@pytest.mark.parametrize("catalogue", [1, 2])
@pytest.mark.parametrize("games,stored,current", [
    (["memory"], 199, 299),
    (["memory", "treasures"], 299, 499),
])
def test_pre_launch_orders_match_only_the_stored_price(catalogue, games, stored, current):
    from commerce import Order, session_matches

    managed = catalogue == 2
    code = "txcd_10201000"
    order = Order(id="a"*48, player_id="b"*48, items=[[game, "life"] for game in games],
                  amount=stored, catalogue=catalogue, session_id="cs_test_" + "a"*48,
                  selection={"managed_tax_code":code} if managed else {},
                  label="Memory Gardens upgrade" if len(games) == 1 else "Mystic Games bundle")
    provider = FakeCheckout()
    provider.create(order, ORIGIN)
    paid = provider.pay({"id":order.id})
    assert paid["metadata"]["catalogue"] == str(catalogue)
    line = paid["line_items"]["data"][0]
    if managed:
        assert paid["metadata"]["platform"] == "mystic_games"
        paid.update(managed_payments={"enabled":True}, automatic_tax={"enabled":True,"status":"complete"},
                    total_details={"amount_discount":0, "amount_tax":0},
                    customer_details={"address":{"country":"GB"}})
        line.update(currency="gbp", amount_subtotal=stored, amount_discount=0, amount_tax=0)
        line["price"].update(type="one_time", tax_behavior="inclusive")
        line["price"]["product"].update(name=order.label, tax_code=code)
    assert session_matches(order, paid, lines=True)
    assert not session_matches(order, {**paid, "amount_total":current, "amount_subtotal":current}, lines=False)
    line["price"]["unit_amount"] = current
    assert not session_matches(order, paid, lines=True)
