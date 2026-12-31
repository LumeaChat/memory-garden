"""Pinned account wire protocol with immutable revisions and shared settlement."""
import json
import time
from typing import Literal

from fastapi import Depends, HTTPException, Request

from .migration import clear_id
from .postgres import Postgres
from pydantic import Field
from .service import Input, conflict, digest, encode

Game = Literal["memory", "treasures"]


def clock():
    return time.time_ns() // 1_000_000


def archive(db, owner, game, source, revision, body):
    """Trusted offline import only. Never accept these values over HTTP."""
    if revision < 0 or not source:
        raise ValueError("Invalid source revision")
    latest = db.execute("""SELECT revision,body FROM legacy_versions WHERE owner=?
        AND game=? AND source=? ORDER BY revision DESC LIMIT 1""", (owner, game, source)).fetchone()
    if latest and latest == (revision, encode(body)):
        return False
    if latest and latest[0] >= revision:
        conflict("Divergent or stale legacy revision")
    db.execute("INSERT INTO legacy_versions VALUES(?,?,?,?,?)",
               (owner, game, source, revision, encode(body)))
    return True


def guard(db, owner, game):
    if db.execute("""SELECT 1 FROM legacy_versions WHERE owner=? AND game=?
        UNION ALL SELECT 1 FROM ledger WHERE owner=? AND receipt=?""",
        (owner, game, owner, "opening:"+game)).fetchone():
        conflict("Reconcile legacy evidence before verified play")


def install(stage, owner, player, socket):
    import economy
    from commerce import owned
    from sqlalchemy.orm import object_session
    store = Postgres(socket, "mystic_verifier")

    def exchange(request, account, subject, game, world, payload=None):
        received = clock()
        with store.transaction() as db:
            guard(db, account, game)
            if db.execute("SELECT 1 FROM verified_runs WHERE owner=? AND game=?", (account, game)).fetchone():
                conflict("Resolve prior replay history before switching engines")
            grants = {r[0] for r in db.execute(
                "SELECT world FROM sanctuary_rights WHERE owner=? AND game=?", (account, game))}
            ownership = owned(object_session(subject), subject.id)
            cap = 500 if (game, "life") in ownership else 50
            if cap > 50:
                grants.update(w for g,w in ownership if g==game)
            if world not in economy.WORLDS or world != "life" and world not in grants:
                raise HTTPException(403, "Sanctuary locked")
            previous = db.execute("""SELECT revision,mutation,fingerprint,body FROM cloud_history
                WHERE owner=? AND game=? ORDER BY revision DESC LIMIT 1""", (account, game)).fetchone()
            rev, mutation, fingerprint, raw = previous or (0, None, None, "{}")
            worlds = json.loads(raw)
            state = worlds.setdefault(world, economy.blank())
            # Keep inaccessible rounds in the immutable history and out of the client.
            held = {k:r for k,r in state["rounds"].items() if r["level"] > cap}
            for key in held:
                del state["rounds"][key]
            wallet = store.balances(db, account)
            if payload:
                if isinstance(payload.command, economy.Start) and payload.command.level > cap:
                    raise HTTPException(403, "Upgrade required")
                if payload.player != subject.id:
                    raise HTTPException(403, "Session changed")
                key = digest(world+"|"+payload.model_dump_json())
                if (payload.mutation, key) != (mutation, fingerprint):
                    if payload.revision != rev or db.execute(
                            "SELECT 1 FROM cloud_history WHERE owner=? AND game=? AND mutation=?",
                            (account, game, payload.mutation)).fetchone():
                        conflict("Reload newer cloud revision")
                    state.update(coins=wallet["coins"], crystals=wallet["crystals"])
                    rounds = {k: (v["level"], v["mode"]) for k,v in state["rounds"].items()}
                    economy.apply(game, state, payload, cap, timed_enabled=True,
                                  received=received, now=clock())
                    if world == "life" and isinstance(payload.command, economy.Start):
                        for item in state["rounds"].values():
                            if item["level"] == payload.command.level:
                                item["spriteVersion"] = 1
                    delta = {k: state[k]-wallet[k] for k in ("coins", "crystals")}
                    receipt = state["receipt"]
                    if any(delta.values()):
                        if receipt:
                            level, mode = rounds[receipt["id"]]
                            award = "complete" if receipt["first"] else "record-"+mode
                            event = clear_id(game, level, award, world)
                        elif isinstance(payload.command, (economy.Peek, economy.Exchange)):
                            event = encode(["purchase", game, world, payload.mutation])
                        else:
                            conflict("Unverified transaction")
                        if min(state["coins"], state["crystals"]) < 0 or not db.execute(
                                "INSERT INTO ledger VALUES(?,?,?,?) ON CONFLICT DO NOTHING",
                                (account, event, game, encode(delta))).rowcount:
                            conflict("Insufficient funds or duplicate receipt")
                        wallet = store.balances(db, account)
                    state["rounds"].update(held)
                    body = encode(worlds)
                    if len(body.encode()) > 2097152:
                        raise HTTPException(413, "Finish outstanding rounds")
                    rev += 1
                    mutation = payload.mutation
                    db.execute("INSERT INTO cloud_history VALUES(?,?,?,?,?,?)",
                               (account, game, rev, mutation, key, body))
            now = clock()
            return dict(player=subject.id, sessionExpires=request.state.session_expires,
                world=world, timedAvailable=game=="memory", revision=rev, mutation=mutation,
                entitlementReview=bool(held or state["completed"] > cap),
                limits=[cap if w=="life" or w in grants else 0 for w in economy.WORLDS],
                data=dict(version=1, completedThrough=state["completed"],
                          rounds=[economy.visible_round(r, now) for r in state["rounds"].values() if r["level"] <= cap]),
                collections=[worlds.get(w, {}).get("cards", []) for w in economy.WORLDS],
                cardOrders=[economy.CARD_ORDERS[w][game] for w in economy.WORLDS],
                crystalCollections=[worlds.get(w, {}).get("earnedCrystals", 0) for w in economy.WORLDS],
                ledger=dict(coins=wallet["coins"], crystals=wallet["crystals"],
                            **{k:state[k] for k in ("cards","purchases")},
                            receipt=None if held else state["receipt"]))

    @stage.get("/economy/{game}")
    def load(game: Game, request: Request, world: str="life", account=Depends(owner), subject=Depends(player)):
        return exchange(request, account, subject, game, world)

    @stage.post("/economy/{game}")
    def save(game: Game, request: Request, payload: economy.EconomyWrite, world: str="life",
             account=Depends(owner), subject=Depends(player)):
        return exchange(request, account, subject, game, world, payload)


class Trade(Input):
    action: Literal["coins", "crystal", "buy", "pair"]
    picks: list[Literal["lift", "recall", "carpet", "blast"]]
    mutation: str = Field(pattern=r"^[a-f0-9-]{36}$")


def install_trades(stage, owner, socket):
    store = Postgres(socket, "mystic_verifier")

    @stage.post("/trade/mosaics")
    def trade(data: Trade, account=Depends(owner)):
        with store.transaction() as db:
            guard(db, account, "mosaics")
            current = db.execute("SELECT state FROM verified_runs WHERE owner=? AND game='mosaics'",
                                 (account,)).fetchone()
            highest = 1+json.loads(current[0])["completed"] if current else 1
            thresholds = dict(lift=10, recall=15, carpet=20, blast=30)
            count = {"pair":2, "buy":1}.get(data.action, 0)
            if (len(data.picks) != count or len(set(data.picks)) != count
                    or any(highest < thresholds[k] for k in data.picks)):
                raise HTTPException(422, "Invalid or locked booster")
            if count == 2:
                delta = {"crystals":-1, **dict.fromkeys(data.picks, 5)}
            elif count == 1:
                kind, = data.picks
                delta = {"coins": -50 if kind in ("lift","recall") else -100, kind:1}
            else:
                sign = 1 if data.action=="coins" else -1
                delta = {"coins":200*sign, "crystals":-sign}
            event = encode(["trade", data.mutation])
            old = db.execute("SELECT changes FROM ledger WHERE owner=? AND receipt=?",
                             (account, event)).fetchone()
            if old and old[0] != encode(delta):
                conflict("Mutation already used")
            if not old:
                db.execute("INSERT INTO ledger VALUES(?,?,?,?)", (account,event,"mosaics",encode(delta)))
            balances = store.balances(db, account)
            if min(balances.values()) < 0:
                conflict("Insufficient funds")
            return balances
