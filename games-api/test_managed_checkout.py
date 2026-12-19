"""Local signed fixtures only. No account credentials or network calls."""
from copy import deepcopy
from unittest.mock import Mock
from types import SimpleNamespace

import pytest
from sqlalchemy.orm import Session

from commerce import Order, RefundEvidence, SupplyConsent
from production_operations import decide
from stripe_checkout import StripeCheckout
from app import create_app, make_engine
from test_accounts import ORIGIN, TEST_ADDRESS, client, verify_player
from test_commerce import FakeCheckout, checkout, signed_event

# Synthetic classification for request shape only. No product classification implied.
CODE = "txcd_10201000"


def test_modes_and_inline_product():
    for active in (False, True):
        provider = StripeCheckout("sk_test_fixture", "whsec_fixture", managed=str(int(active)), approved_code=CODE)
        provider.client = Mock()
        order = Order(id="fixture", player_id="player", amount=299, label="Mystic Games bundle",
                      items=[["memory","life"],["treasures","life"]], catalogue=2 if active else 1,
                      selection={"managed_tax_code": CODE} if active else {})
        provider.create(order, "https://example.test")
        args = provider.client.v1.checkout.sessions.create.call_args
        request = args.args[0]
        assert args.kwargs["options"]["idempotency_key"] == "mystic:fixture"
        assert request["mode"] == "payment" and "automatic_tax" not in request
        line, = request["line_items"]
        price = line["price_data"]
        assert line["quantity"] == 1 and price["unit_amount"] == 299 and price["currency"] == "gbp"
        assert request["metadata"] == price["product_data"]["metadata"] == order.metadata_fields()
        if active:
            assert request["managed_payments"] == {"enabled":True} and "adaptive_pricing" not in request
            assert price["product_data"]["tax_code"] == CODE and price["tax_behavior"] == "inclusive"
            assert request["payment_intent_data"]["metadata"] == order.metadata_fields()
        else:
            assert request["adaptive_pricing"] == {"enabled":False} and "managed_payments" not in request
            assert "tax_code" not in price["product_data"]
    for live, enabled, code in [(True,"0",""), (True,"1",CODE), (False,"1",""), (False,"1","txcd_10201003")]:
        key = "rk_live_fixture" if live else "sk_test_fixture"
        provider = StripeCheckout(key, "whsec_fixture", live=live, managed=enabled, approved_code=code)
        provider.client = Mock()
        with pytest.raises(ValueError):
            provider.create(order, "https://example.test")
        assert not provider.client.mock_calls


def test_managed_evidence_and_shared_events(tmp_path, monkeypatch):
    url = "sqlite:///" + str(tmp_path / "managed.db")
    provider, inbox = FakeCheckout(), []
    engine = make_engine(url, testing=True)
    provider.tax_code = CODE
    provider.managed = True
    provider.checkout_enabled = True
    app = create_app(url, ORIGIN, lambda *message: inbox.append(message), testing=True,
                     checkout_provider=provider, legal_address=TEST_ADDRESS)

    def create(order, origin):
        session = FakeCheckout.create(provider, order, origin)
        session.update(managed_payments={"enabled": True}, automatic_tax={"enabled":True, "status":None},
                       total_details={"amount_discount":0, "amount_shipping":0, "amount_tax":0})
        line = session["line_items"]["data"][0]
        line.update(currency="gbp", amount_subtotal=order.amount, amount_discount=0, amount_tax=0)
        line["price"].update(type="one_time", tax_behavior="inclusive")
        line["price"]["product"].update(name=order.label, tax_code=CODE)
        provider.sessions[session["id"]] = session
        return deepcopy(session)
    monkeypatch.setattr(provider, "create", create)
    with client(app) as player, client(app) as hook:
        verify_player(player, inbox, "managed@example.com")
        order = checkout(player, "memory").json()["order"]
        event = provider.pay(order)
        event.update(customer_details={"address":{"country":"NL"}},
                     automatic_tax={"enabled":True, "status":"complete"},
                     presentment_details={"presentment_currency":"eur","presentment_amount":241})
        event["total_details"]["amount_tax"] = 35
        line = event.pop("line_items")["data"][0]
        line["amount_tax"] = 35
        current = deepcopy(event)
        current["line_items"] = {"data":[line], "has_more":False}
        provider.sessions[event["id"]] = current
        intent = dict(id=event["payment_intent"], livemode=False, currency="gbp", status="succeeded",
                      amount=199, amount_received=199, metadata=event["metadata"],
                      managed_payments={"enabled":True}, presentment_details=event["presentment_details"])
        provider.payment = lambda ref: deepcopy(intent)
        unrelated = dict(id="cs_test_unrelated", metadata={"application":"other"}, livemode=False)
        assert signed_event(hook, unrelated, event_id="evt_other").status_code == 200
        assert signed_event(hook, {**event,"metadata":{**event["metadata"],"order":"a"*48}}).status_code == 503
        assert signed_event(hook, {**event,"metadata":{}}).status_code == 503
        for obj, key, bad in [
            (event,"currency","eur"), (event,"amount_total",201), (event,"client_reference_id","another"),
            (event,"managed_payments",None), (event,"customer_details",{"address":{"country":"US"}}),
            (event,"automatic_tax",{"enabled":True,"status":"failed"}),
            (event["total_details"],"amount_tax",34), (current,"presentment_details",None),
            (line,"quantity",2), (line,"amount_tax",36), (line,"amount_total",198),
            (line["price"],"unit_amount",200), (line["price"],"tax_behavior","exclusive"),
            (line["price"]["product"],"tax_code","other"), (line["price"]["product"],"metadata",{}),
            (intent,"amount_received",200), (intent,"presentment_details",None), (intent,"status","processing"),
        ]:
            with monkeypatch.context() as patch:
                patch.setitem(obj, key, bad)
                assert signed_event(hook, event).status_code == 400, key
        assert signed_event(hook,event,signed=False).status_code == 400
        assert not player.get("/commerce").json()["ownership"]
        refund = dict(id="ch_test",livemode=False,payment_intent=intent["id"],currency="gbp",
                      refunded=True,amount=199,amount_refunded=199,presentment_details=event["presentment_details"])
        provider.sessions_for_payment = lambda ref: {"has_more":False,"data":[event]}
        assert signed_event(hook,refund,"charge.refunded","evt_early").status_code == 503
        provider.sessions_for_payment = lambda ref: {"has_more":False,"data":[]}
        provider.payment = lambda ref: {"id":ref, "livemode":False, "metadata":{}}
        assert signed_event(hook,{**refund,"payment_intent":"pi_other"},"charge.refunded","evt_other_charge").status_code == 200
        provider.payment = lambda ref: deepcopy(intent)
        for _ in range(2):
            assert signed_event(hook,event,"checkout.session.async_payment_succeeded").status_code == 200
        assert len(player.get("/commerce").json()["ownership"]) == 1
        assert signed_event(hook,refund,"charge.refunded","evt_refund").status_code == 200
        assert len(player.get("/commerce").json()["ownership"]) == 1
        mismatch = {**refund, "presentment_details":{"presentment_currency":"eur","presentment_amount":242}}
        assert signed_event(hook,mismatch,"charge.refunded","evt_wrong_fx").status_code == 200
        assert signed_event(hook,refund,"charge.dispute.created","evt_dispute").status_code == 200
        assert signed_event(hook,refund,"refund.created","evt_created").status_code == 200
        with Session(engine) as db:
            consent = db.get(SupplyConsent,order["id"])
            assert "2.41 EUR" in consent.confirmation and "£1.99 GBP" in consent.confirmation
            assert consent.terms["payment"] == {"currency":"eur","amount":241,"taxGBPMinor":35}
            assert db.get(RefundEvidence,"evt_refund").details["amount_refunded"] == 199
            assert not db.get(RefundEvidence,"evt_other_charge")
            args = SimpleNamespace(order=order["id"], action="revoke", operator="fixture", case="fixture")
            for evidence in ("evt_wrong_fx","evt_dispute","evt_created"):
                args.evidence = evidence
                with pytest.raises(ValueError):
                    decide(db,args)
            args.evidence = "evt_refund"
            decide(db,args)
