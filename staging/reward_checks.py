from concurrent.futures import ThreadPoolExecutor

import economy

from .rewards import mosaic
from .migration import clear_id, mosaic_slot


def check_rewards(client, prefix):
    def issue(game, mode, level=1):
        res = client.post(prefix+"rounds/"+game, json={"mode": mode, "level": level})
        res.raise_for_status()
        return res.json()["ticket"]

    def submit(game, ticket, actions, **extra):
        return client.post(prefix+"replay/"+game, json=dict(ticket=ticket, actions=actions, **extra))

    def balance(game):
        return client.get(prefix+"wallet/"+game).json()["coins"]

    for mode, level in [("timed", 1), ("classic", 2), ("developer", 1)]:
        assert client.post(prefix+"rounds/memory", json=dict(level=level, mode=mode)).status_code == 422
    ticket = issue("memory", "classic")
    deck = economy.memory_deck(1)
    pairs = [[0, i] for tile in range(6) for i, t in enumerate(deck) if t == tile]
    for extra in [{"won": True}, {"finishLevel": True}, {"coins": 99}, {"developer": True}]:
        assert submit("memory", ticket, pairs, **extra).status_code == 422
    assert submit("memory", ticket, [[0, 99]]).status_code == 422
    assert submit("memory", ticket, pairs[:-1]).status_code == 422
    assert submit("treasures", ticket, pairs).status_code == 409
    assert balance("memory") == 0
    with ThreadPoolExecutor(2) as pool:
        statuses = list(pool.map(lambda _: submit("memory", ticket, pairs).status_code, range(2)))
        assert sorted(statuses) == [200, 409], statuses
    assert submit("memory", ticket, pairs).status_code == 409
    assert submit("memory", issue("memory", "memory"), pairs).json()["awarded"]["coins"] == 0
    assert balance("treasures") == 1
    # A slower first record, then a genuine personal best, awards one crystal.
    for mistakes, expected in [(2, 0), (1, 1), (0, 0)]:
        # Use level two, which has a different deck.
        deck2 = economy.memory_deck(2)
        wrong2 = next(i for i, tile in enumerate(deck2) if tile != deck2[0])
        turns = [[0, 0], [0, wrong2]] * mistakes + [
            [0, i] for tile in range(6) for i, t in enumerate(deck2) if t == tile]
        run = issue("memory", "classic", 2)
        assert submit("memory", run, turns).json()["awarded"]["crystals"] == expected
    assert client.get(prefix+"wallet/treasures").json()["crystals"] == 1

    ticket = issue("treasures", "easy")
    moves = [[0, 5, 8], [0, 3, 8], [0, 7, 3], [0, 2, 11]]
    assert submit("treasures", ticket, [[0, 0, 0]]).status_code == 422
    assert submit("treasures", ticket, moves[:-1]).status_code == 422
    assert submit("treasures", ticket, moves).json()["awarded"]["coins"] == 1
    assert submit("treasures", ticket, moves).status_code == 409
    assert balance("mosaics") == 3

    assert client.post(prefix+"rounds/mosaics", json=dict(level=1, mode="restore")).status_code == 422
    for phase, count, amount in [("shatter", 17, 25), ("restore", 14, 35)]:
        ticket = issue("mosaics", phase)
        lanes = [i % (2 if phase == "restore" and i >= 10 else 4) for i in range(count)]
        assert submit("mosaics", ticket, lanes[:-1]).status_code == 422
        assert submit("mosaics", ticket, lanes+[2]).status_code == 422
        result = submit("mosaics", ticket, lanes)
        assert result.status_code == 200, result.text
        assert result.json()["awarded"]["coins"] == amount
        assert submit("mosaics", ticket, lanes).status_code == 409
    assert all(balance(game) == 63 for game in ["memory", "treasures", "mosaics"])
    assert client.get(prefix+"saves/mosaics").json()["highest"] == 76
    assert clear_id("mosaics", mosaic_slot(8, "daisy-original"), "restore") == clear_id(
        "mosaics", mosaic_slot(32, "daisy-original"), "restore")
    key, changes = mosaic(6, "shatter", [0, 1, 2, 3, 0])
    assert key == clear_id("mosaics", "sea-turtle-1", "shatter") and changes["coins"] == 15
    for route in [1, 2]:
        assert mosaic(6, "shatter", [0, 1, 2, 3, 0], route=route) == (key, changes)
    print("Three replay verifiers, forgeries, stale tickets, concurrent settlement and wallet passed")

    from uuid import uuid4
    mutation = str(uuid4())
    trade = prefix+"trade/mosaics"
    assert client.post(trade, json=dict(action="buy", picks=["lift"], mutation=mutation)).status_code == 422
    for _ in range(2):
        result = client.post(trade, json=dict(action="coins", picks=[], mutation=mutation))
        assert result.json()["coins"] == 263
    assert client.post(trade, json=dict(action="crystal", picks=[], mutation=mutation)).status_code == 409
    assert client.post(trade, json=dict(action="coins", picks=[], mutation=str(uuid4()))).status_code == 409
    assert balance("memory") == 263


def cloud_conflicts(client, prefix):
    from uuid import uuid4
    path = prefix+"economy/treasures"
    original = client.get(path).json()
    payload = dict(player=original["player"], revision=original["revision"],
                   mutation=str(uuid4()), data={"version":1,"completedThrough":1,"rounds":[]},
                   command={"type":"start","level":2,"mode":"easy","replaces":None})
    forged = dict(payload, data=dict(payload["data"], completedThrough=49))
    assert client.post(path, json=forged).status_code == 422
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda _: client.post(path,json=payload), range(2)))
    assert all(r.status_code==200 for r in results)
    assert results[0].json()["revision"] == results[1].json()["revision"] == payload["revision"]+1
    assert client.post(path, json=dict(payload, mutation=str(uuid4()))).status_code == 409
    assert client.get(path).json()["ledger"]["coins"] == 58
    print("Cloud retry, forged progress and stale revision checks passed")
