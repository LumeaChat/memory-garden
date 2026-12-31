"""Signed Stripe fixtures only, on the disposable, gated games host."""
from types import SimpleNamespace

import pytest
from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import Session
from production_operations import decide

import economy
import psycopg
from app import COOKIE
from fastapi.testclient import TestClient
from test_commerce import CONSENT, signed_event

from .integrated import ORIGIN
from .later_checks import fixture
from .postgres import DATABASE
from .service import digest, encode

SHOP = "/games-api/commerce"
API = "/games-api/stage2/"


def review(socket, order, game):
    # Exercise the pinned operator validation, without the operator CLI or provider.
    assert socket.startswith("/tmp/mystic-stage2.")
    engine = create_engine(URL.create("postgresql+psycopg", username="postgres", database=DATABASE,
                           query={"host":socket,"options":"-c search_path=identity_stage"}))
    try:
        with Session(engine) as db, db.begin():
            args = SimpleNamespace(order=order["id"], operator="synthetic", case="fixture", action="revoke")
            for evidence in ("evt_partial_", "evt_charge.dispute.created"):
                args.evidence = evidence+game
                with pytest.raises(ValueError, match="Only confirmed full-order refunds"):
                    decide(db, args)
            args.evidence = "evt_charge.refunded"+game
            decide(db, args)
            decide(db, args)
    finally:
        engine.dispose()


def run(socket, headers, routed, fake):
    with TestClient(routed, base_url=ORIGIN, headers=headers) as c, psycopg.connect(
            host=socket, user="postgres", dbname=DATABASE, autocommit=True) as db:
        def checkout(game):
            return c.post(SHOP+"/checkout", json=dict(consent=CONSENT, selection=dict(type="games", games=[game])))

        def event(obj, kind="checkout.session.completed", **kwargs):
            return signed_event(c, obj, kind, prefix="/games-api", **kwargs)

        def access(game):
            return c.get(API+"access/"+game).json()["owned"]

        assert checkout("memory").status_code == 401
        from . import launch_checks
        launch_checks.check(socket,db,c)
        from .boundary_checks import check
        check(socket, db, c)
        for game, mode, price in (("memory","classic",299), ("treasures","easy",299), ("mosaics","shatter",249)):
            secret = fixture(socket, 1, 50, "synthetic")
            c.cookies.set(COOKIE, secret)
            player = db.execute("SELECT player_id FROM identity_stage.mystic_tickets WHERE token_hash=%s",
                                (digest(secret),)).fetchone()[0]
            owner = "player:"+digest("mystic-stage2/"+player)
            route = API+"rounds/"+game

            def start(level):
                return c.post(route, json=dict(level=level,mode=mode))

            def progress(n):
                db.execute("""INSERT INTO mystic.verified_runs VALUES(%s,%s,'',%s)
                    ON CONFLICT(owner,game) DO UPDATE SET state=excluded.state""",
                    (owner,game,encode(dict(economy.blank(),completed=n,routeVersion=1))))

            if game=="memory":
                progress(5)
                deck = economy.memory_deck(6)
                actions = [[0,i] for tile in sorted(set(deck)) for i,t in enumerate(deck) if t==tile]
                for first in (True,False):
                    proof = dict(ticket=start(6).json()["ticket"],actions=actions)
                    reward = c.post(API+"replay/memory",json=proof).json()["awarded"]
                    assert (reward["coins"]>0)==first
            progress(49)
            start(50).raise_for_status()
            progress(50)
            assert start(51).status_code == 403
            assert not c.get(SHOP+"?checkout=success").json()["ownership"]
            order = checkout(game).json()["order"]
            assert order["amount"] == price and checkout(game).json()["order"]["id"] == order["id"]
            c.post(SHOP+"/cancel").raise_for_status()
            assert not access(game)
            order = checkout(game).json()["order"]
            session = fake.sessions["cs_test_"+order["id"]]
            session.update(status="complete", payment_status="unpaid")
            event(session,"checkout.session.async_payment_failed",event_id="evt_failed_"+game).raise_for_status()
            assert not access(game)
            order = checkout(game).json()["order"]
            paid = fake.pay(order)
            eid = "evt_paid_"+game
            assert event(paid, signed=False, event_id=eid).status_code == 400
            for bad in (dict(amount_total=1), dict(client_reference_id="wrong"), dict(currency="usd")):
                assert event({**paid,**bad},event_id=eid).status_code==400
            assert not access(game)
            for _ in range(2):
                event(paid, event_id=eid).raise_for_status()
            event(paid, "checkout.session.expired", event_id="evt_late_"+game).raise_for_status()
            assert access(game) and checkout(game).status_code == 409
            assert not any(access(other) for other in ("memory","treasures","mosaics") if other != game)
            ticket = start(51).json()["ticket"]
            with TestClient(routed, base_url=ORIGIN, headers=headers) as restored:
                restored.cookies.set(COOKIE,secret)
                assert restored.get(API+"access/"+game).json()["owned"]
            if game != "mosaics":
                db.execute("DELETE FROM mystic.verified_runs WHERE owner=%s AND game=%s",(owner,game))
                path = API+"economy/"+game
                assert c.get(path+"?world=moon").status_code == 403

                def claim(world, method):
                    return c.post(SHOP+"/claim",json=dict(game=game,world=world,method=method))

                claim("moon","complimentary").raise_for_status()
                assert claim("forest","crystals").status_code == 409
                db.execute("INSERT INTO mystic.ledger VALUES(%s,'ten',%s,%s)",(owner,game,encode(dict(crystals=10))))
                for _ in range(2):
                    claim("forest","crystals").raise_for_status()
                assert c.get(path+"?world=forest").json()["ledger"]["crystals"] == 0
                progress(50)
                ticket = start(51).json()["ticket"]
            charge = dict(livemode=False, payment_intent=paid["payment_intent"], amount=price,
                          amount_refunded=price, refunded=True, currency="gbp")
            event(dict(charge,amount_refunded=1,refunded=False),"charge.refunded",
                  event_id="evt_partial_"+game).raise_for_status()
            for kind in ("charge.dispute.created","charge.refunded"):
                event(charge,kind,event_id="evt_"+kind+game).raise_for_status()
            assert access(game) and any(
                o["reviewEvents"] for o in c.get(SHOP).json()["orders"])
            review(socket, order, game)
            assert not access(game) and start(51).status_code == 403
            assert c.post(API+"replay/"+game,json=dict(ticket=ticket,actions=[1])).status_code == 403
            event(paid,event_id="evt_again_"+game).raise_for_status()
            assert not access(game)
            print("Signed checkout, access and refund decision passed",game,flush=True)
