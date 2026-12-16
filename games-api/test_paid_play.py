"""Paid authorization, independent journeys and migration invariants."""
import json
import subprocess
from pathlib import Path
from uuid import uuid4

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

import economy
from app import EconomyEvent, EconomySave
from commerce import Ownership
from migrate import upgrade
from test_accounts import client, post
from test_commerce import checkout, commerce_service, signed_event
from test_economy import body, memory_win, open_games, solutions


def path(game, world):
    return f"economy/{game}?world={world}"


def read(browser, game, world):
    response = browser.get("/" + path(game, world))
    assert response.status_code == 200
    return response.json()


def write(browser, game, world, view, expected=200, **details):
    response = post(browser, path(game, world), **body(view, **details))
    assert response.status_code == expected, response.text
    return response.json()


def issue(browser, game, world, view, level, mode, expected=200):
    return write(browser, game, world, view, expected=expected,
                 command={"type":"start","level":level,"mode":mode,"replaces":None})


def unlocked(engine, player, game):
    """Fixture for already purchased worlds. Checkout and grants have separate integration tests."""
    with Session(engine) as db:
        db.add_all(Ownership(player_id=player,game=game,world=world,source="checkout")
                   for world in economy.WORLDS)
        db.commit()


def set_progress(engine, player, game, world, completed):
    with Session(engine) as db:
        row = db.get(EconomySave,(player,game,world))
        if row is None:
            row = EconomySave(player_id=player,game=game,sanctuary=world,revision=0,
                              mutation=str(uuid4()),request_hash="fixture",state=economy.blank())
            db.add(row)
        row.state = {**row.state,"completed":completed}
        db.commit()


def test_upgrade_preserves_inflight_life_and_migration(commerce_service):
    app,inbox,provider,engine = commerce_service
    with client(app) as browser:
        open_games(browser,inbox)
        free = read(browser,"memory","life")
        player = free["player"]
        set_progress(engine,player,"memory","life",100)
        with Session(engine) as db:
            row = db.get(EconomySave,(player,"memory","life"))
            row.state = {**row.state,"coins":16,"crystals":2,"cards":[25,75],"records":{"1:1:classic":8}}
            db.add(EconomyEvent(player_id=player,game="memory",sanctuary="life",revision=1,
                                operation="completion",coins=1,crystals=4,detail={"fixture":True}))
            db.add(EconomyEvent(player_id=player,game="memory",sanctuary="life",revision=2,
                                operation="exchange",coins=-200,crystals=1,detail={"fixture":True}))
            db.commit()
        free = read(browser,"memory","life")
        for level in (101,500):
            issue(browser,"memory","life",free,level,"classic",422)
        for world in economy.WORLDS[1:]:
            assert browser.get("/"+path("memory",world)).status_code == 403
            assert post(browser,path("memory",world),**body(free)).status_code == 403
        opened = issue(browser,"memory","life",free,100,"classic")
        checkpoint = body(opened,actions=[[0,0]])
        applied = post(browser,path("memory","life"),**checkpoint).json()
        with Session(engine) as db:
            row = db.get(EconomySave,(player,"memory","life"))
            row.state = {key:value for key,value in row.state.items() if key not in ("cardOrder","earnedCrystals")}
            db.commit()
        order = checkout(browser,"memory").json()["order"]
        assert signed_event(browser,provider.pay(order)).status_code == 200
        upgrade(engine)
        upgrade(engine)
        restored = read(browser,"memory","life")
        assert restored["limits"] == [500,0,0,0]
        assert restored["data"] == applied["data"] and restored["revision"] == applied["revision"]
        assert restored["ledger"] == applied["ledger"]
        assert restored["cardOrders"][0] == economy.CARD_ORDERS["life"]["memory"]
        assert restored["crystalCollections"] == [4,0,0,0]
        with Session(engine) as db:
            migrated = db.get(EconomySave,(player,"memory","life"))
            assert migrated.state["records"] == {"1:1:classic":8}
        assert post(browser,path("memory","life"),**checkpoint).json() == restored
        assert post(browser,"commerce/claim",game="memory",world="moon",method="complimentary").status_code == 200
        assert read(browser,"memory","moon")["data"]["completedThrough"] == 0
        assert read(browser,"treasures","life")["limits"] == [100,0,0,0]
        issued = issue(browser,"memory","life",restored,101,"memory")
        assert sorted(round_["level"] for round_ in issued["data"]["rounds"]) == [100,101]


@pytest.mark.parametrize("game", ["memory","treasures"])
def test_high_level_wins_and_wallet_in_every_world(commerce_service, solutions, game):
    app,inbox,_,engine = commerce_service
    with client(app) as browser:
        open_games(browser,inbox)
        player = read(browser,game,"life")["player"]
        unlocked(engine,player,game)
        coins = crystals = 0
        for index,world in enumerate(economy.WORLDS):
            mode = (["classic","memory","classic","memory"] if game == "memory"
                    else ["easy","medium","hard","hard"])[index]
            set_progress(engine,player,game,world,499)
            before = read(browser,game,world)
            assert before["limits"] == [500]*4
            active = issue(browser,game,world,before,500,mode)
            if game == "memory":
                actions = memory_win(active["data"]["rounds"][0])
            else:
                actions = [[0,a,b] for a,b,_ in solutions[mode][499]["solution"]]
            assert write(browser,game,world,active,422,actions=[[0,999,999]])
            mutation = str(uuid4())
            won = write(browser,game,world,active,actions=actions,mutation=mutation)
            assert write(browser,game,world,active,actions=actions,mutation=mutation) == won
            assert won["data"] == {"version":1,"completedThrough":500,"rounds":[]}
            assert won["ledger"]["receipt"]["earned"] == ["milestone-crystal","card-500","sanctuary-crystal","sanctuary-crystal"]
            coins += economy.COINS[mode]
            crystals += 3
            assert (won["ledger"]["coins"],won["ledger"]["crystals"]) == (coins,crystals)
        mirror = read(browser,game,"life")
        assert mirror["collections"] == [[500]]*4
        assert mirror["crystalCollections"] == [3]*4
        assert mirror["ledger"]["coins"] == coins and mirror["ledger"]["crystals"] == crystals
        with Session(engine) as db:
            assert {event.sanctuary for event in db.scalars(select(EconomyEvent))} == set(economy.WORLDS)


def test_separate_rounds_stale_world_write_and_all_milestones(commerce_service):
    app,inbox,_,engine = commerce_service
    with client(app) as browser:
        open_games(browser,inbox)
        player = read(browser,"memory","life")["player"]
        unlocked(engine,player,"memory")
        life = issue(browser,"memory","life",read(browser,"memory","life"),1,"classic")
        moon_before = read(browser,"memory","moon")
        moon = issue(browser,"memory","moon",moon_before,1,"classic")
        assert life["data"]["rounds"][0]["id"] != moon["data"]["rounds"][0]["id"]
        assert write(browser,"memory","life",life,409,actions=[[0,0]])
        forged = body(moon,actions=[[0,0]])
        forged["data"]["rounds"][0]["id"] = life["data"]["rounds"][0]["id"]
        assert post(browser,path("memory","moon"),**forged).status_code == 422
        assert read(browser,"memory","life")["data"]["rounds"] == life["data"]["rounds"]
        reward_world = "forest"
        wallet = 0
        for level in [25,75,100,150,250,375,500]:
            set_progress(engine,player,"memory",reward_world,level-1)
            opened = issue(browser,"memory",reward_world,read(browser,"memory",reward_world),level,"classic")
            actions = memory_win(opened["data"]["rounds"][0])
            won = write(browser,"memory",reward_world,opened,actions=actions)
            wallet += 1 + (level == 100) + 2 * (level == 500)
            assert won["ledger"]["crystals"] == wallet
            replay = issue(browser,"memory",reward_world,won,level,"classic")
            again = write(browser,"memory",reward_world,replay,actions=actions)
            assert again["ledger"]["receipt"]["earned"] == []
            assert again["ledger"]["crystals"] == wallet
        assert again["ledger"]["cards"] == list(economy.MILESTONES)
        assert again["collections"] == [[],[],[],list(economy.MILESTONES)]


def test_same_puzzle_record_is_independent_per_world(commerce_service):
    app,inbox,_,engine = commerce_service
    with client(app) as browser:
        open_games(browser,inbox)
        first = read(browser,"memory","life")
        unlocked(engine,first["player"],"memory")
        for world in ("moon","tropical"):
            for mistakes, expected in [(2,[]),(0,["record-crystal"]),(0,[])]:
                current = read(browser,"memory",world)
                started = issue(browser,"memory",world,current,1,"classic")
                actions = memory_win(started["data"]["rounds"][0],mistakes=mistakes)
                won = write(browser,"memory",world,started,actions=actions)
                assert won["ledger"]["receipt"]["earned"] == expected
        assert won["crystalCollections"] == [0,1,1,0]
        assert won["ledger"]["crystals"] == 2


def test_all_card_identities_match_approved_art():
    root = Path(__file__).resolve().parents[1]
    command = ["node", str(root / "games-api/build-treasure-boards.cjs"), "--cards"]
    assert json.loads(subprocess.check_output(command)) == economy.CARD_ORDERS
    tracked = set(subprocess.check_output(["git","ls-files","preview-500/assets/cards"],cwd=root,text=True).splitlines())
    slugs = {"life":"tree-of-life","moon":"moonlight","tropical":"tropical-paradise","forest":"enchanted-forest"}
    paths = {f"preview-500/assets/cards/{slugs[world]}/{directory}/{name}.png"
             for world,games in economy.CARD_ORDERS.items()
             for game,directory in [("memory","memory-garden"),("treasures","mystic-treasures")]
             for name in games[game]}
    assert len(paths) == 48
    assert paths <= tracked
