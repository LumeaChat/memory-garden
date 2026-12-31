"""Focused private shop checks. All payments and accounts are synthetic."""
from unittest.mock import patch
from itertools import combinations

import psycopg
from app import COOKIE
from fastapi.testclient import TestClient
from test_commerce import CONSENT, signed_event

from .catalogue import PRICES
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
            # A change in the current price must never reprice an open order.
            with patch.dict(PRICES,{tuple(ids):price+1}):
                resumed=buy(ids).json()["order"]
                assert resumed["id"]==order["id"] and resumed["amount"]==price
            paid=fake.pay(order)
            def send(payload,key="paid",signed=True):
                return signed_event(client,payload,prefix="/games-api",event_id=f"evt_{key}_{n}",signed=signed)
            assert send(paid,signed=False).status_code==400
            for field,value in (("amount_total",1),("client_reference_id","wrong"),("currency","usd")):
                assert send({**paid,field:value}).status_code==400
            assert not library()
            # No browser session or redirect selects the recipient of a webhook.
            original=client.cookies.get(COOKIE)
            player()
            send(paid).raise_for_status()
            assert not library()
            client.cookies.set(COOKIE,original)
            for key in ("paid","again"):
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
        account=player()
        browser_checks(client,db,account)


def browser_checks(client, db, account):
    import os
    from playwright.sync_api import sync_playwright
    from pathlib import Path
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        page=browser.new_page(reduced_motion="reduce")
        page.set_default_timeout(7000)
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        def serve(route):
            r=route.request
            if not r.url.startswith(ORIGIN+"/"):
                return route.abort()
            reply=client.request(r.method,r.url,headers=r.all_headers(),content=r.post_data_buffer)
            if reply.status_code>=400:
                errors.append((r.url,reply.status_code))
            route.fulfill(status=reply.status_code,content_type=reply.headers.get("content-type","text/plain"),
                          body=reply.content)
        page.route("**/*",serve)
        def offers(expected):
            buttons=page.locator("button[data-games]")
            if expected:
                buttons.first.wait_for()
            else:
                page.get_by_text("You own all three games.",exact=False).wait_for()
            actual=buttons.evaluate_all("bs=>bs.map(b=>[b.dataset.games,b.textContent])")
            assert {k for k,_ in actual}==set(expected),actual
            assert all(f"£{EXPECTED[k]/100:.2f}" in text for k,text in actual)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        for size,w,h in [("desktop",1280,920),("mobile",390,844)]:
            page.set_viewport_size(dict(width=w,height=h))
            page.goto(ORIGIN+"/")
            page.locator("#manor").wait_for()
            page.locator(".shopLink").click()
            offers(EXPECTED)
            page.wait_for_load_state("networkidle")
            page.screenshot(path=Path("staging/screenshots")/f"shop-{size}.png",full_page=True)
        page.locator('[data-games="memory mosaics treasures"]').click()
        page.locator("dialog.digital-supply-consent").wait_for()
        page.keyboard.press("Escape")
        page.goto(ORIGIN+"/preview-500/launch-candidate/index.html?game=memory&account=1&view=shop")
        offers(EXPECTED)
        page.locator("#exchange").wait_for()
        page.locator("#shop-worlds").wait_for()
        for number in range(1,4):
            for owned in combinations(("memory","treasures","mosaics"),number):
                # Reset only this disposable visual fixture before each permutation.
                db.execute("DELETE FROM identity_stage.mystic_ownership WHERE player_id=%s AND source='synthetic'",(account,))
                for game in owned:
                    db.execute("INSERT INTO identity_stage.mystic_ownership VALUES (%s,%s,'life','synthetic',NULL)",(account,game))
                page.goto(ORIGIN+"/?shop=1")
                offers([key for key in EXPECTED if not set(key.split()).intersection(owned)])
        assert not errors,errors[:5]
        print("Desktop/mobile shop, in-game shop, consent and owned exclusions passed")
        browser.close()
