"""Focused private shop checks. All payments and accounts are synthetic."""
import psycopg
from app import COOKIE
from fastapi.testclient import TestClient
from test_commerce import CONSENT, signed_event

from .integrated import ORIGIN
from .later_checks import fixture
from .postgres import DATABASE
from .service import digest

API = "/games-api/commerce"
EXPECTED = {"memory":299, "treasures":299, "mosaics":249, "memory treasures":499,
            "memory mosaics":449, "mosaics treasures":449, "memory mosaics treasures":699}


def run(socket, headers, routed, fake):
    assert socket.startswith("/tmp/mystic-stage2.")
    with TestClient(routed, base_url=ORIGIN, headers=headers) as client, psycopg.connect(
            host=socket,user="postgres",dbname=DATABASE,autocommit=True) as db:
        def player():
            secret=fixture(socket,1,1,"synthetic")
            client.cookies.set(COOKIE,secret)
            return db.execute("SELECT player_id FROM identity_stage.mystic_tickets WHERE token_hash=%s",
                              (digest(secret),)).fetchone()[0]

        def buy(ids, **extra):
            return client.post(API+"/checkout",json=dict(consent=CONSENT,
                               selection=dict(type="games",games=ids,**extra)))

        def library():
            return {(i["game"],i["world"]) for i in client.get(API).json()["ownership"]}

        assert {" ".join(o["games"]):o["pence"] for o in client.get("/shop.json").json()}==EXPECTED
        assert buy(["memory"]).status_code==401
        player()
        assert buy(["memory"],amount=1).status_code==422
        assert buy(["manor"]).status_code==422
        assert buy(["memory","memory"]).status_code==409
        for n,(name,price) in enumerate(EXPECTED.items()):
            account=player()
            ids=name.split()
            order=buy(ids[::-1]).json()["order"]
            assert order["amount"]==price and order["currency"]=="gbp"
            assert order["items"]==[[g,"life"] for g in ids]
            assert buy(ids).json()["order"]["id"]==order["id"]
            paid=fake.pay(order)
            def send(payload,key="paid",signed=True):
                return signed_event(client,payload,prefix="/games-api",event_id=f"evt_{key}_{n}",signed=signed)
            assert send(paid,signed=False).status_code==400
            for field,value in (("amount_total",1),("client_reference_id","wrong"),("currency","usd")):
                assert send({**paid,field:value}).status_code==400
            assert not library()
            for key in ("paid","paid","again"):
                send(paid,key).raise_for_status()
            assert library()=={(g,"life") for g in ids}
            assert buy(ids).status_code==409
            assert buy([ids[0]]).status_code==409
            assert buy(["memory","mosaics","treasures"]).status_code==409
            assert db.execute("SELECT count(*) FROM identity_stage.mystic_ownership WHERE player_id=%s AND order_id=%s",
                              (account,order["id"])).fetchone()[0]==len(ids)
            print("Verified",name,price,flush=True)
            player()
            assert not library()
        account=player()
        order=buy(["memory","mosaics"]).json()["order"]
        db.execute("INSERT INTO identity_stage.mystic_ownership VALUES (%s,'memory','life','synthetic',NULL)",(account,))
        assert buy(["memory","mosaics"]).status_code==409
        signed_event(client,fake.pay(order),prefix="/games-api",event_id="evt_late_overlap").raise_for_status()
        assert library()=={("memory","life")}
        assert client.get(API).json()["pending"]["status"]=="review"
        print("Stale checkout and late payment routed to review",flush=True)
