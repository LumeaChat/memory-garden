from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app import Base, COOKIE, Player, RateLimit, Ticket, create_app, digest, make_engine, now
from migrate import upgrade

ORIGIN = "https://games.example.com"
PASSWORD = "a local test password"
NEW_PASSWORD = "another local test password"


@pytest.fixture
def service(tmp_path):
    url = "sqlite:///" + str(tmp_path / "accounts.db")
    inbox = []
    app = create_app(url, ORIGIN, lambda *message: inbox.append(message), testing=True)
    return app, inbox, make_engine(url, testing=True), url


def client(app, **kwargs):
    return TestClient(app, base_url=ORIGIN, headers={"Origin": ORIGIN}, **kwargs)


def post(browser, path, **body):
    return browser.post("/" + path, json=body)


def token(message):
    return message[2].rsplit("=", 1)[1]


def verify_player(browser, inbox, email):
    assert post(browser, "register", email=email, password=PASSWORD).status_code == 202
    assert post(browser, "verify", token=token(inbox[-1])).status_code == 200
    assert post(browser, "login", email=email, password=PASSWORD).status_code == 200


def test_registration_resend_expiry_reuse_and_cookie(service):
    app, inbox, engine, _ = service
    with client(app) as browser:
        email = "first@example.com"
        registered = post(browser, "register", email=email, password=PASSWORD, game="memory")
        duplicate = post(browser, "register", email=email, password=PASSWORD)
        assert registered.status_code == duplicate.status_code == 202
        assert registered.json() == duplicate.json()
        assert len(inbox) == 1 and "/platform-preview/account.html?game=memory#verify=" in inbox[0][2]
        assert post(browser, "login", email=email, password=PASSWORD).json() == post(
            browser, "login", email="missing@example.com", password=PASSWORD).json()
        old = token(inbox[-1])
        with engine.begin() as connection:
            connection.execute(update(Ticket).values(expires=now()-timedelta(seconds=1)))
        assert post(browser, "verify", token=old).status_code == 400
        assert post(browser, "resend-verification", email=email).status_code == 202
        fresh = token(inbox[-1])
        assert post(browser, "verify", token=fresh).status_code == 200
        assert post(browser, "verify", token=fresh).status_code == 400
        login = post(browser, "login", email=email, password=PASSWORD)
        assert login.status_code == 200
        cookie = login.headers["set-cookie"]
        assert all(value in cookie for value in ("HttpOnly", "Secure", "SameSite=lax", "Path=/"))
        with Session(engine) as session:
            assert session.scalar(select(Player.password)).startswith("$argon2id$")
            assert session.get(Ticket, digest(browser.cookies[COOKIE])) is not None
        assert browser.get("/me").json() == {"email": email}
        with engine.begin() as connection:
            connection.execute(update(Ticket).values(expires=now()-timedelta(seconds=1)))
        assert browser.get("/me").status_code == 401
        assert post(browser, "logout").status_code == 200
        assert COOKIE not in browser.cookies


def test_players_ownership_concurrent_registration_and_origin(service):
    app, inbox, _, _ = service
    with client(app) as a, client(app) as b:
        verify_player(a, inbox, "a@example.com")
        verify_player(b, inbox, "b@example.com")
        with client(app) as anonymous:
            assert anonymous.get("/library").status_code == 401
            assert post(anonymous, "library", game="memory").status_code == 401
        assert a.post("/library", json={"game": "memory"}, headers={"Origin": "https://foreign.example"}).status_code == 403
        assert a.post("/library", json={"game": "memory"}, headers={"Origin": "null"}).status_code == 403
        assert a.get("/library", headers={"Origin": "https://foreign.example"}).status_code == 403
        assert post(a, "library", game="paid").status_code == 422
        cookie = a.cookies[COOKIE]

        def add(_):
            with client(app, cookies={COOKIE: cookie}) as peer:
                return post(peer, "library", game="memory").status_code

        with ThreadPoolExecutor(4) as pool:
            assert list(pool.map(add, range(8))) == [200]*8
        assert a.get("/library").json() == {"games": [{"game": "memory", "access": "free"}]}
        assert b.get("/library").json() == {"games": []}
        assert post(a, "logout").status_code == 200
        with client(app, cookies={COOKIE: cookie}) as replay:
            assert replay.get("/me").status_code == 401


def test_concurrent_reset_consumption_and_login_revocation(service):
    app, inbox, _, _ = service
    email = "reset@example.com"
    with client(app) as a:
        verify_player(a, inbox, email)
        assert post(a, "request-reset", email=email).status_code == 202
        raw = token(inbox[-1])
        barrier = Barrier(3)

        def race(action):
            with client(app) as browser:
                barrier.wait(timeout=10)
                if action == "reset":
                    response = post(browser, "reset", token=raw, password=NEW_PASSWORD)
                else:
                    response = post(browser, "login", email=email, password=PASSWORD)
                return response.status_code, browser.cookies.get(COOKIE)

        with ThreadPoolExecutor(3) as pool:
            first, second, concurrent_login = pool.map(race, ["reset", "reset", "login"])
        assert sorted([first[0], second[0]]) == [200, 400]
        assert a.get("/me").status_code == 401
        if concurrent_login[1]:
            with client(app, cookies={COOKIE: concurrent_login[1]}) as stale:
                assert stale.get("/me").status_code == 401
        assert post(a, "login", email=email, password=PASSWORD).status_code == 401
        assert post(a, "login", email=email, password=NEW_PASSWORD).status_code == 200


def test_mail_failure_recovery_and_durable_limits(tmp_path):
    url = "sqlite:///" + str(tmp_path / "retry.db")
    inbox = []

    def fail(*message):
        raise RuntimeError("sensitive provider response")

    email = "retry@example.com"
    with client(create_app(url, ORIGIN, fail, testing=True)) as a:
        response = post(a, "register", email=email, password=PASSWORD)
        assert response.status_code == 202 and "sensitive" not in response.text
        for _ in range(3):
            assert post(a, "register", email=email, password=PASSWORD).status_code == 202
    with client(create_app(url, ORIGIN, lambda *m: inbox.append(m), testing=True)) as b:
        assert b.post("/register", json={"email": email, "password": PASSWORD},
                      headers={"X-Forwarded-For": "203.0.113.1"}).status_code == 429
        assert post(b, "resend-verification", email=email).status_code == 202
        assert post(b, "verify", token=token(inbox[-1])).status_code == 200


def test_storage_failure_is_generic_and_validation_omits_password(service):
    app, _, engine, _ = service
    with client(app) as browser:
        response = post(browser, "register", email="first@example.com", password="do-not-echo")
        assert response.status_code == 422 and "do-not-echo" not in response.text
        RateLimit.__table__.drop(engine)
        response = post(browser, "register", email="first@example.com", password=PASSWORD)
        assert response.status_code == 503 and "unavailable" in response.text
        assert PASSWORD not in response.text


def test_migrations_adopt_foundation_and_are_repeatable(service):
    _, _, engine, _ = service
    Base.metadata.drop_all(engine)
    for table in (Player.__table__, Ticket.__table__):
        table.create(engine)
    upgrade(engine)
    upgrade(engine)
    with Session(engine) as session:
        assert not session.scalars(select(RateLimit)).all()
