"""Only invoked inside the disposable integration cluster."""
from pathlib import Path
import base64
import os
import secrets

from fastapi import FastAPI, Request
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL

import commerce  # register the pinned ownership table before fixture setup
from app import Base, COOKIE, create_app
from legal import TERMS_VERSION
from mystic_hosting import dispatch

from .reward_checks import check_rewards
from .cookie_browser import check
from .integrated import ORIGIN, candidate
from .postgres import DATABASE


def setup(socket):
    assert socket.startswith("/tmp/mystic-stage2.")
    engine = create_engine(URL.create("postgresql+psycopg", username="postgres",
                           database=DATABASE, query={"host": socket, "port": "5432"}))
    with engine.begin() as db:
        for statement in (
            "CREATE ROLE mystic_identity LOGIN CONNECTION LIMIT 2",
            "GRANT CONNECT ON DATABASE mystic_stage2 TO mystic_identity",
            "ALTER ROLE mystic_identity SET search_path = identity_stage",
            "SET ROLE mystic_owner", "CREATE SCHEMA identity_stage",
            "SET search_path = identity_stage",
            "GRANT USAGE ON SCHEMA identity_stage TO mystic_identity"):
            db.execute(text(statement))
        Base.metadata.create_all(db)
        db.exec_driver_sql(Path("staging/claim.sql").read_text())
        db.exec_driver_sql("REVOKE ALL ON FUNCTION spend_crystals(text,text,text) FROM PUBLIC")
        db.exec_driver_sql("GRANT EXECUTE ON FUNCTION spend_crystals(text,text,text) TO mystic_identity")
        db.exec_driver_sql("""GRANT SELECT ON mystic_refund_decisions, mystic_retained_purchases TO mystic_identity""")
        db.exec_driver_sql("""GRANT SELECT, INSERT ON mystic_ownership, mystic_library,
            mystic_payment_events, mystic_refund_evidence, mystic_crystal_claims TO mystic_identity""")
        db.exec_driver_sql("""GRANT SELECT, INSERT, UPDATE ON mystic_orders, mystic_supply_consents TO mystic_identity""")
        db.execute(text("""GRANT SELECT, INSERT, UPDATE, DELETE ON mystic_players,
            mystic_tickets, mystic_rate_limits, mystic_player_profiles,
            mystic_terms_acceptances TO mystic_identity"""))
    engine.dispose()


def run():
    socket = os.environ["PGHOST"]
    setup(socket)
    mail = []
    from test_commerce import FakeCheckout
    fake = FakeCheckout()
    games = candidate(socket, create_app, lambda *args: mail.append(args), fixture=fake)
    lumea = FastAPI()

    @lumea.get("/me")
    def echo(request: Request):
        return [request.cookies, request.headers.get("authorization")]

    gate = base64.b64encode(b"mystic:" + secrets.token_bytes(32))
    routed = dispatch(lumea, games, {"lumea.invalid"}, token=gate)
    headers = {"origin": ORIGIN, "authorization": "Basic " + gate.decode(), "x-mystic-stage": "2"}
    prefix = "/games-api/stage2/"
    if os.getenv("STAGE4_SHOP_ONLY")=="1":
        from . import shop_checks
        return shop_checks.run(socket,headers,routed,fake)
    from . import payment_checks
    payment_checks.run(socket, headers, routed, fake)
    mail.clear()
    from . import later_checks
    later_checks.run(routed, headers, COOKIE)
    with TestClient(routed, base_url=ORIGIN) as client:
        assert client.get("/games-api/me").status_code == 401
        client.headers.update(headers)
        assert client.get(prefix+"wallet/memory").status_code == 401
        assert client.post("/games-api/commerce/webhook").status_code == 400
        assert client.get("https://unknown.invalid/me").status_code == 421
        assert client.get("https://lumea.invalid/games-api/me").status_code == 404
        probe = client.get("https://lumea.invalid/me", headers={
            "cookie": "lumea=kept; "+COOKIE+"=excluded", "authorization": "Bearer synthetic"})
        assert probe.json() == [{"lumea": "kept"}, "Bearer synthetic"]
        login = dict(email="synthetic@example.com", password=secrets.token_urlsafe(24))
        client.post("/games-api/register", json=dict(**login, terms_accepted=True,
                    terms_version=TERMS_VERSION)).raise_for_status()
        assert len(mail) == 1 and mail[0][:2] == (login["email"], "verify")
        assert client.post("/games-api/login", json=login).status_code == 401
        client.post("/games-api/verify", json={"token": mail[0][2].split("#verify=")[1]}).raise_for_status()
        response = client.post("/games-api/login", json=login)
        response.raise_for_status()
        assert all(v in response.headers["set-cookie"] for v in (COOKIE, "Secure", "HttpOnly", "SameSite=lax"))
        assert client.post(prefix+"guest", headers={"origin": "https://evil.invalid"}).status_code == 403
        assert client.post(prefix+"guest", headers={"x-mystic-stage": ""}).status_code == 403
        assert client.post(prefix+"wallet/memory", json={"coins": 9}).status_code == 405
        proof = client.post(prefix+"guest").json()["proof"]
        upload = {"x-mystic-guest": proof}
        path = prefix+"guest/memory"
        assert client.post(path, headers=upload, json=dict(source="mystic-preview-500:developer",
                           snapshot={"coins": 9})).status_code == 403
        client.post(path, headers=upload, json=dict(source="memory-garden-v1",
                    snapshot={"coins": 999})).raise_for_status()
        assert client.post(prefix+"link", json=dict(proof=proof, confirm=False)).status_code == 422
        assert client.get(prefix+"evidence/memory").json() == []
        client.post(prefix+"link", json=dict(proof=proof, confirm=True)).raise_for_status()
        assert len(client.get(prefix+"evidence/memory").json()) == 1
        for game in ["memory", "treasures", "mosaics"]:
            path = prefix+"saves/"+game
            body = dict(expected=0, highest=76, progress={"game": game})
            client.put(path, json=body).raise_for_status()
            assert client.put(path, json=body).status_code == 409
            assert client.get(path).json()["progress"] == body["progress"]
            assert client.get(prefix+"wallet/"+game).json()["coins"] == 0
        old = client.cookies.get(COOKIE)
        check(client, COOKIE, old)
        check_rewards(client, prefix)
        client.post("/games-api/logout").raise_for_status()
        assert client.get(path, headers={"cookie": COOKIE+"="+old}).status_code == 401
        from .play_check import play
        login["email"] = "player@example.com"
        client.post("/games-api/register", json=dict(**login, terms_accepted=True, terms_version=TERMS_VERSION)).raise_for_status()
        client.post("/games-api/verify", json={"token": mail[-1][2].split("#verify=")[1]}).raise_for_status()
        client.post("/games-api/login", json=login).raise_for_status()
        assert client.get(prefix+"economy/treasures?world=moon").status_code == 403
        from .postgres import Postgres, OPERATOR
        from .service import digest
        identity = client.get(prefix+"economy/memory").json()["player"]
        with Postgres(socket, OPERATOR).transaction() as db:
            db.execute("INSERT INTO sanctuary_rights VALUES(?,?,?)",
                       ("player:"+digest("mystic-stage2/"+identity), "treasures", "moon"))
        import psycopg
        with psycopg.connect(host=socket,user="postgres",dbname=DATABASE) as db:
            db.execute("INSERT INTO identity_stage.mystic_ownership VALUES (%s,'memory','life','synthetic',NULL),(%s,'memory','forest','synthetic',NULL)", (identity,identity))
        assert client.get(prefix+"economy/memory?world=forest").status_code==200
        assert client.get(prefix+"economy/memory?world=moon").status_code==403
        assert client.get(prefix+"economy/treasures?world=forest").status_code==403
        play(client, COOKIE, client.cookies.get(COOKIE))
        from .reward_checks import cloud_conflicts
        cloud_conflicts(client, prefix)
    print("Pinned cookie, captured mail, routing, CSRF, guest consent, saves and ledger checks passed")


if __name__ == "__main__":
    run()
