import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from pathlib import Path
from uuid import uuid4

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

import economy
from app import COOKIE, EconomyEvent, EconomySave
from migrate import upgrade
from test_accounts import client, post, service, verify_player


def open_games(browser, inbox, email="reward@example.com"):
    verify_player(browser, inbox, email)
    for game in ("memory", "treasures"):
        assert post(browser, "library", game=game).status_code == 200


def current(browser, game):
    response = browser.get("/economy/" + game)
    assert response.status_code == 200
    return response.json()


def body(view, *, command=None, actions=None, mutation=None):
    rounds = [{key: round_[key] for key in ("id", "actions", "sound")} for round_ in view["data"]["rounds"]]
    if actions is not None:
        rounds[0]["actions"] = actions
    return {"player": view["player"], "revision": view["revision"],
            "mutation": mutation or str(uuid4()), "command": command,
            "data": {"version":1, "completedThrough":view["data"]["completedThrough"], "rounds":rounds}}


def send(browser, game, view, expected=200, **kwargs):
    response = post(browser, "economy/" + game, **body(view, **kwargs))
    assert response.status_code == expected, response.text
    return response.json()


def start(browser, game, view, level, mode, replaces=None):
    return send(browser, game, view, command={"type":"start", "level":level, "mode":mode, "replaces":replaces})


def memory_win(round_, mistakes=0, prefix=()):
    deck = round_["deck"]
    wrong = next(i for i, tile in enumerate(deck) if tile != deck[0])
    return list(prefix) + [[0,0], [0,wrong]] * mistakes + [
        [0,i] for tile in range(len(deck)//2) for i, value in enumerate(deck) if value == tile
    ]


def seed(engine, view, completed, coins=0, game="memory"):
    with Session(engine) as session:
        state = economy.blank()
        state.update(completed=completed, coins=coins)
        row = session.get(EconomySave, (view["player"], game, "life"))
        if row is None:
            row = EconomySave(player_id=view["player"], game=game, sanctuary="life", revision=0,
                              mutation=str(uuid4()), request_hash="fixture")
            session.add(row)
        row.state = state
        session.commit()


def test_memory_replay_records_assistance_and_conflicting_claims(service):
    app, inbox, engine, _ = service
    with client(app) as browser:
        open_games(browser, inbox)
        view = current(browser, "memory")
        for mode, mistakes, prefix, coins, earned in (
            ("classic", 3, [], 1, []),
            ("classic", 0, [[1]], 0, []),
            ("classic", 3, [], 0, []),
            ("classic", 2, [], 0, ["record-crystal"]),
            ("classic", 1, [], 0, []),
            ("memory", 0, [], 0, []),
        ):
            view = start(browser, "memory", view, 1, mode)
            round_ = view["data"]["rounds"][0]
            actions = memory_win(round_, mistakes, prefix)
            payload = body(view, actions=actions)
            if coins:
                checkpoint = send(browser, "memory", view, actions=actions[:2])
                assert checkpoint["ledger"]["coins"] == checkpoint["data"]["completedThrough"] == 0
                assert send(browser, "memory", checkpoint, actions=[], expected=422)
                view = checkpoint
                payload = body(view, actions=actions)
                cookie = browser.cookies[COOKIE]

                def claim(request):
                    with client(app, cookies={COOKIE: cookie}) as peer:
                        return post(peer, "economy/memory", **request)

                with ThreadPoolExecutor(2) as pool:
                    responses = list(pool.map(claim, [payload, {**payload,"mutation":str(uuid4())}]))
                assert sorted(response.status_code for response in responses) == [200,409]
                if responses[0].status_code != 200:
                    payload = {**payload, "mutation": responses[1].json()["mutation"]}
            receipt = post(browser, "economy/memory", **payload)
            assert receipt.status_code == 200
            assert post(browser, "economy/memory", **payload).json() == receipt.json()
            view = receipt.json()
            assert view["ledger"]["receipt"] == {"id":round_["id"], "first":bool(coins), "coins":coins, "earned":earned}
            assert view["data"]["rounds"] == []
        assert view["ledger"]["coins"] == 1 and view["ledger"]["crystals"] == 1
        assert current(browser, "treasures")["ledger"]["coins"] == 0
        with Session(engine) as session:
            events = list(session.scalars(select(EconomyEvent).order_by(EconomyEvent.revision)))
            assert [(event.coins, event.crystals) for event in events] == [(1,0),(0,1)]


@pytest.fixture(scope="module")
def solutions():
    source = Path(__file__).with_name("build-treasure-boards.cjs")
    boards = json.loads(subprocess.check_output(["node", str(source), "--solutions"]))
    for mode, levels in boards.items():
        assert [{key: value for key, value in board.items() if key != "solution"} for board in levels] == economy.BOARDS[mode]
    return boards


@pytest.mark.parametrize("mode,coins", [("easy",1),("medium",2),("hard",3)])
def test_treasures_replays_real_candidate_puzzles_and_losses(service, solutions, mode, coins):
    app, inbox, _, _ = service
    canonical = solutions[mode][0]
    actions = [[0, source, target] for source, target, _ in canonical["solution"]]
    with client(app) as browser:
        open_games(browser, inbox)
        view = start(browser, "treasures", current(browser, "treasures"), 1, mode)
        round_ = view["data"]["rounds"][0]
        assert round_["initial"] == canonical["shelves"] and round_["moveLimit"] == canonical["moveLimit"]
        assert send(browser, "treasures", view, expected=422, actions=[[0,0,0]])
        # Produce a legal loss by choosing non-winning legal moves until stuck or out of moves.
        replay, failed = deepcopy(round_), []
        while replay["moves"] < replay["moveLimit"]:
            front = [tile for shelf in replay["shelves"] for tile in shelf["front"]]
            candidates = ([0,a,b] for a,tile in enumerate(front) if tile is not None
                          for b,empty in enumerate(front) if empty is None)
            for action in candidates:
                trial = deepcopy(replay)
                economy.treasure_action(trial, action)
                if not trial["won"]:
                    break
            else:
                break
            replay = trial
            failed.append(action)
        assert failed and (replay["moves"] == replay["moveLimit"] or not any(
            tile is None for shelf in replay["shelves"] for tile in shelf["front"]))
        view = send(browser, "treasures", view, actions=failed)
        assert view["ledger"]["coins"] == view["data"]["completedThrough"] == 0
        assert view["data"]["rounds"][0]["moves"] == len(failed)
        view = start(browser, "treasures", view, 1, mode, round_["id"])
        view = send(browser, "treasures", view, actions=actions)
        assert view["ledger"]["coins"] == coins and view["ledger"]["receipt"]["first"]
        view = start(browser, "treasures", view, 1, mode)
        view = send(browser, "treasures", view, actions=actions)
        assert view["ledger"]["coins"] == coins and not view["ledger"]["receipt"]["first"]


def test_rewards_milestones_and_spending_are_atomic(service):
    app, inbox, engine, _ = service
    with client(app) as a:
        open_games(a, inbox)
        for level, earned in ((25,["milestone-crystal","card-25"]), (75,["milestone-crystal","card-75"]),
                              (100,["milestone-crystal","completion-crystal"])):
            seed(engine, current(a,"memory"), level-1, coins=209)
            view = start(a,"memory",current(a,"memory"),level,"classic")
            view = send(a,"memory",view,actions=memory_win(view["data"]["rounds"][0]))
            assert view["ledger"]["receipt"]["earned"] == earned
        view = start(a,"memory",view,100,"classic")
        round_id = view["data"]["rounds"][0]["id"]
        peek = {"type":"peek","round":round_id}
        send(a,"memory",view,command=peek,expected=422)
        send(a,"memory",view,actions=[[1],[1],[1]],expected=422)
        view = send(a,"memory",view,actions=[[1],[1]],command=peek)
        assert view["ledger"]["coins"] == 205 and view["ledger"]["purchases"] == {round_id:1}
        assert send(a,"memory",view,actions=[[1],[1],[1],[1]],expected=422)
        view = send(a,"memory",view,actions=[[1],[1],[1]])
        cookie = a.cookies[COOKIE]
        command = {"type":"exchange"}
        requests = [body(view,command=command),body(view,command=command)]

        def exchange(payload):
            with client(app,cookies={COOKIE:cookie}) as peer:
                return post(peer,"economy/memory",**payload)

        with ThreadPoolExecutor(2) as pool:
            outcomes = list(pool.map(exchange,requests))
        assert sorted(response.status_code for response in outcomes) == [200,409]
        winner = next(i for i,response in enumerate(outcomes) if response.status_code == 200)
        assert exchange(requests[winner]).json() == outcomes[winner].json()
        latest = current(a,"memory")
        assert latest["ledger"]["coins"] == 5 and latest["ledger"]["crystals"] == 3
        send(a,"memory",latest,command=command,expected=422)
        assert current(a,"memory") == latest


def test_forgery_ownership_and_provisional_migration(service):
    app, inbox, engine, _ = service
    with client(app) as a, client(app) as b, client(app) as anonymous:
        open_games(a, inbox)
        verify_player(b, inbox, "other-rewards@example.com")
        assert anonymous.get("/economy/memory").status_code == 401
        assert b.get("/economy/memory").status_code == 403
        assert post(b,"library",game="memory").status_code == 200
        view = current(a,"memory")
        for level, mode in [(2,"classic"),(101,"classic"),(1,"timed"),(1,"hard")]:
            send(a,"memory",view,command={"type":"start","level":level,"mode":mode,"replaces":None},expected=422)
        assert post(b,"economy/memory",**body(view)).status_code == 403
        stale = a.get("/saves/memory").json()
        assert post(a,"saves/memory",player=stale["player"],revision=0,mutation=str(uuid4()),
                    data={"version":1,"completedThrough":75,"rounds":[]}).status_code == 200
        upgrade(engine)
        upgrade(engine)
        assert a.get("/saves/memory").json()["data"]["completedThrough"] == 75
        assert current(a,"memory")["data"]["completedThrough"] == 0
        view = start(a,"memory",view,1,"classic")
        for field,value in [("won",True),("deck",[0,0]),("mode","hard"),("moves",1),("coins",200),("level",100)]:
            payload = body(view)
            payload["data"]["rounds"][0][field] = value
            assert post(a,"economy/memory",**payload).status_code == 422
        payload = body(view)
        payload["data"]["completedThrough"] = 2
        assert post(a,"economy/memory",**payload).status_code == 422
        assert post(a,"economy/treasures",**body(view)).status_code == 409
        assert a.post("/economy/memory",content=b" "*(512*1024+1)).status_code == 413
        assert current(a,"memory")["ledger"]["coins"] == 0
