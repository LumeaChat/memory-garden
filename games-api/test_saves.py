from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from uuid import uuid4

from sqlalchemy import update

from app import COOKIE, Ticket, digest, now
from test_accounts import client, post, service, verify_player


def write(browser, current, *, data=None, mutation=None, game="memory"):
    return post(browser, f"saves/{game}", player=current["player"], revision=current["revision"],
                mutation=mutation or str(uuid4()), data=data if data is not None else current["data"])


def test_save_isolation_revision_retries_and_completion(service):
    app, inbox, engine, _ = service
    with client(app) as a, client(app) as b, client(app) as anonymous:
        verify_player(a, inbox, "save-a@example.com")
        verify_player(b, inbox, "save-b@example.com")
        assert anonymous.get("/saves/memory").status_code == 401
        assert a.get("/saves/memory").status_code == 403
        assert post(a, "library", game="memory").status_code == 200
        assert post(b, "library", game="memory").status_code == 200
        initial = a.get("/saves/memory").json()
        assert write(b, initial).status_code == 403
        assert a.get("/saves/treasures").status_code == 403

        partial = {"version":1, "completedThrough":0, "rounds":[{
            "id":"a-memory-round", "level":1, "mode":"classic", "deck":list(range(6))*2,
            "moves":1, "opened":[], "found":[0,6], "peekUses":0, "assisted":False,
            "won":False, "sound":True, "clockLeft":60000, "clockTotal":60000, "clockExpired":False
        }]}
        mutation = str(uuid4())
        stored = write(a, initial, data=partial, mutation=mutation)
        assert stored.status_code == 200
        assert write(a, initial, data=partial, mutation=mutation).json() == stored.json()
        assert stored.json()["data"] == partial
        assert b.get("/saves/memory").json()["data"]["rounds"] == []

        completed = {"version":1, "completedThrough":1, "rounds":[]}
        cookie = a.cookies[COOKIE]

        def save(data):
            with client(app, cookies={COOKIE: cookie}) as peer:
                return write(peer, stored.json(), data=data).status_code

        with ThreadPoolExecutor(2) as pool:
            assert sorted(pool.map(save, [completed, completed])) == [200, 409]
        assert a.get("/saves/memory").json()["data"] == completed
        assert write(a, stored.json(), data=partial).status_code == 409
        assert write(a, a.get("/saves/memory").json(), data=partial).status_code == 409
        with engine.begin() as connection:
            connection.execute(update(Ticket).where(Ticket.token_hash == digest(cookie)).values(
                expires=now()-timedelta(seconds=1)))
        assert a.get("/saves/memory").status_code == 401


def test_save_schema_and_size(service):
    app, inbox, _, _ = service
    with client(app) as a:
        verify_player(a, inbox, "schema@example.com")
        assert post(a, "library", game="memory").status_code == 200
        current = a.get("/saves/memory").json()
        for extra in ({"coins":50}, {"testPaid":True}, {"unlocked":["moon"]}, {"completedThrough":101},
                      {"rounds":[{"mode":"timed","level":1}]}, {"version":2}):
            assert write(a, current, data={**current["data"], **extra}).status_code == 422
        assert a.post("/saves/memory", content=b" " * (512 * 1024 + 1)).status_code == 413
        assert a.get("/saves/memory").json() == current
