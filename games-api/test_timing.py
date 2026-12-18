"""Controlled-clock coverage for verified account Against the Clock."""
from uuid import uuid4

import pytest
from sqlalchemy.orm import Session

from app import create_app, make_engine
from commerce import Ownership
from test_accounts import ORIGIN, TEST_ADDRESS, client, post
from test_economy import body, memory_win, open_games
from test_paid_play import set_progress


class Clock:
    def __init__(self):
        self.now = 1_800_000_000_000

    def __call__(self):
        return self.now

    def advance(self, milliseconds):
        self.now += milliseconds


@pytest.fixture
def timed_service(tmp_path):
    url = "sqlite:///" + str(tmp_path / "timing.db")
    inbox, clock = [], Clock()
    app = create_app(url, ORIGIN, lambda *message: inbox.append(message), testing=True,
                     verified_timing=True, timing_clock=clock, legal_address=TEST_ADDRESS)
    return app, inbox, clock, make_engine(url, testing=True)


def get(browser, world="life"):
    response = browser.get("/economy/memory?world=" + world)
    assert response.status_code == 200
    return response.json()


def send(browser, view, expected=200, **details):
    response = post(browser, "economy/memory?world=" + view["world"], **body(view, **details))
    assert response.status_code == expected, response.text
    return response.json()


def start(browser, view, level=1, replaces=None, expected=200):
    return send(browser, view, expected, command={"type":"start","mode":"timed","level":level,"replaces":replaces})


def timer(browser, view, operation, tile=None, expected=200, mutation=None):
    command = {"type":"timer","operation":operation,"round":view["data"]["rounds"][0]["id"]}
    if tile is not None:
        command["tile"] = tile
    return send(browser, view, expected, command=command, mutation=mutation)


def test_timed_pause_resume_and_expiry(timed_service):
    app,inbox,clock,_ = timed_service
    with client(app) as a, client(app) as b:
        open_games(a,inbox)
        assert post(b,"login",email="reward@example.com",password="a local test password").status_code == 200
        view = start(a,get(a))
        round_ = view["data"]["rounds"][0]
        assert round_["clockLeft"] == 60000 and not round_["clockRunning"]
        timer(a,view,"flip",0,expected=422)
        send(a,view,422,actions=[[0,0]])
        send(a,view,422,command={"type":"peek","round":round_["id"]})
        start(a,view,replaces=round_["id"],expected=422)
        assert start(a,view,level=101,expected=422)
        payload = body(view)
        payload["data"]["rounds"][0]["clockLeft"] = 900000
        assert post(a,"economy/memory",**payload).status_code == 422
        clock.advance(180000)
        running = timer(a,view,"resume")
        clock.advance(12000)
        paused = timer(a,running,"pause")
        assert paused["data"]["rounds"][0]["clockLeft"] == 48000
        assert not paused["data"]["rounds"][0]["clockRunning"]
        timer(a,running,"flip",0,expected=409)
        clock.advance(240000)
        assert get(b)["data"]["rounds"] == paused["data"]["rounds"]
        timer(b,paused,"flip",0,expected=422)
        resumed = timer(b,paused,"resume")
        clock.advance(1000)
        resumed_again = timer(a,resumed,"resume")
        assert resumed_again["data"]["rounds"][0]["clockLeft"] == 47000
        actions = memory_win(round_)
        for _, tile in actions[:-1]:
            resumed_again = timer(b,resumed_again,"flip",tile)
        clock.advance(47000)
        expired = timer(b,resumed_again,"flip",actions[-1][1])
        assert expired["ledger"]["coins"] == expired["data"]["completedThrough"] == 0
        assert expired["data"]["rounds"][0]["clockExpired"]
        assert expired["data"]["rounds"][0]["actions"] == actions[:-1]
        assert not timer(a,expired,"resume")["data"]["rounds"][0]["clockRunning"]
        retry = start(a,get(a),replaces=round_["id"])
        assert retry["data"]["rounds"][0]["id"] != round_["id"]
        assert retry["data"]["rounds"][0]["clockLeft"] == 60000


@pytest.mark.parametrize("world,level", [("life",1),("moon",500)])
def test_verified_timed_win_idempotency_and_cap(timed_service, world, level):
    app,inbox,clock,engine = timed_service
    with client(app) as browser:
        open_games(browser,inbox)
        free = get(browser)
        if level == 500:
            assert browser.get("/economy/memory?world=moon").status_code == 403
            with Session(engine) as db:
                db.add_all(Ownership(player_id=free["player"],game="memory",world=target,source="checkout")
                           for target in ("life","moon"))
                db.commit()
            assert start(browser,get(browser,world),level=500,expected=422)
            set_progress(engine,free["player"],"memory",world,499)
        view = start(browser,get(browser,world),level=level)
        total = view["data"]["rounds"][0]["clockLeft"]
        assert total == (60000 if level == 1 else 100000)
        initial = view["data"]["rounds"][0]
        view = timer(browser,view,"resume")
        actions = memory_win(initial)
        for _, tile in actions[:-1]:
            clock.advance(400)
            view = timer(browser,view,"flip",tile)
        mutation = str(uuid4())
        winner = timer(browser,view,"flip",actions[-1][1],mutation=mutation)
        assert timer(browser,view,"flip",actions[-1][1],mutation=mutation) == winner
        timer(browser,view,"flip",actions[-1][1],expected=409)
        assert winner["data"]["rounds"] == [] and winner["data"]["completedThrough"] == level
        assert winner["ledger"]["coins"] == 1
        assert winner["ledger"]["receipt"]["round"]["won"]
        assert winner["ledger"]["receipt"]["earned"] == (
            ["milestone-crystal","card-500","sanctuary-crystal","sanctuary-crystal"] if level == 500 else [])
        if level == 500:
            assert get(browser)["data"]["completedThrough"] == 0
            assert get(browser)["ledger"]["coins"] == 1
            assert browser.get("/economy/memory?world=forest").status_code == 403


def test_timed_records_are_awarded_once(timed_service):
    app,inbox,_,_ = timed_service
    with client(app) as browser:
        open_games(browser,inbox)
        view = get(browser)
        for mistakes, expected in [(2,[]),(1,["record-crystal"]),(0,[])]:
            view = start(browser,view)
            round_ = view["data"]["rounds"][0]
            actions = memory_win(round_,mistakes=mistakes)
            view = timer(browser,view,"resume")
            for _,tile in actions:
                view = timer(browser,view,"flip",tile)
            assert view["ledger"]["receipt"]["earned"] == expected
        assert view["ledger"]["crystals"] == view["ledger"]["coins"] == 1
