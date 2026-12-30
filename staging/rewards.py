"""Fresh staging accounts only. No client-supplied outcome or financial fields."""
import json
import subprocess
from pathlib import Path
from threading import BoundedSemaphore
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import Depends, HTTPException
from pydantic import Field

from .cloud import guard
from .migration import clear_id, mosaic_slot
from .postgres import Postgres
from .service import Game, Input, conflict, encode

ROOT = Path(__file__).resolve().parents[1]
MOSAIC_WORKERS = BoundedSemaphore(1)


class Start(Input):
    level: int = Field(ge=1, le=50)
    mode: Literal["classic", "memory", "easy", "medium", "hard", "shatter", "restore"]


class PhaseSave(Input):
    expected: int = Field(ge=0)
    snapshot: dict


class Replay(Input):
    checkpoint: PhaseSave | None = None
    ticket: str = Field(min_length=36, max_length=36)
    actions: list[int | Annotated[list[int], Field(min_length=1, max_length=3)]] = Field(
        min_length=1, max_length=12000)


def invalid():
    raise HTTPException(422, "Unsupported or incomplete replay")


def mosaic(level, mode, actions, route=3, assisted=False):
    trace = all(type(a) is list and len(a) in (2, 3) for a in actions)
    if not trace and (len(actions) > 256 or any(type(n) is not int or not 0 <= n < 4 for n in actions)):
        invalid()
    try:
        result = subprocess.run(
            ["node", "--max-old-space-size=128", str(ROOT / "staging/mosaic_verify.cjs")],
            cwd=ROOT / "mystic-tapestries-development",
            input=encode(dict(level=level, stage=mode, actions=actions, route=route, assisted=assisted)),
            text=True, capture_output=True, check=True, timeout=5)
        award = json.loads(result.stdout)
    except (OSError, ValueError, subprocess.SubprocessError):
        raise HTTPException(503, "Mosaic verification unavailable") from None
    if not award:
        invalid()
    slot = mosaic_slot(level, award.pop("catalogId"))
    return clear_id("mosaics", slot, mode), award


def read(db, owner, game):
    return db.execute("SELECT ticket,state FROM verified_runs WHERE owner=? AND game=?",
                      (owner, game)).fetchone()


def install(stage, owner, socket):
    import economy  # exported from the pinned Mystic accounts revision
    store = Postgres(socket, "mystic_verifier")

    def route_version(db, account):
        row = db.execute("SELECT version FROM trusted_routes WHERE owner=?", (account,)).fetchone()
        return row[0] if row else 3

    @stage.get("/route/mosaics")
    def route(account=Depends(owner)):
        with store.transaction() as db:
            guard(db, account, "mosaics")
            return route_version(db, account)

    @stage.post("/rounds/{game}")
    def issue(game: Game, data: Start, account=Depends(owner)):
        with store.transaction() as db:
            guard(db, account, game)
            if db.execute("SELECT 1 FROM cloud_history WHERE owner=? AND game=?", (account, game)).fetchone():
                conflict("Use the existing account round")
            prior = read(db, account, game)
            state = json.loads(prior[1]) if prior else economy.blank()
            if game == "mosaics":
                route = route_version(db, account)
                if prior and state.get("routeVersion", 3) != route:
                    conflict("Resolve route history before changing journey")
                state["routeVersion"] = route
                if data.level != state["completed"]+1 or data.mode != state.get("phase", "shatter"):
                    invalid()
            elif data.level > state["completed"]+1 or data.mode not in economy.MODES[game]:
                invalid()
            ticket = str(uuid4())
            state.update(level=data.level, mode=data.mode)
            db.execute("""INSERT INTO verified_runs VALUES(?,?,?,?)
                ON CONFLICT(owner,game) DO UPDATE SET ticket=excluded.ticket,state=excluded.state""",
                       (account, game, ticket, encode(state)))
        return {"ticket": ticket, "level": data.level, "mode": data.mode}

    @stage.post("/replay/{game}")
    def replay(game: Game, data: Replay, account=Depends(owner)):
        with store.transaction() as db:
            guard(db, account, game)
            if db.execute("SELECT 1 FROM cloud_history WHERE owner=? AND game=?", (account, game)).fetchone():
                conflict("Use the existing account round")
            prior = read(db, account, game)
        if not prior or prior[0] != data.ticket:
            conflict("Unknown or expired round")
        # No DB connection or global write lock held during expensive verification.
        state = json.loads(prior[1])
        level, mode = state["level"], state["mode"]
        if game == "mosaics":
            if not MOSAIC_WORKERS.acquire(timeout=1):
                raise HTTPException(503, "Mosaic verifier busy")
            try:
                key, delta = mosaic(level, mode, data.actions, state.get("routeVersion", 3),
                                    state.get("usedMagic", False))
                state["usedMagic"] = mode == "shatter" and any(n < 0 for n in delta.values())
            finally:
                MOSAIC_WORKERS.release()
            state["phase"] = "restore" if mode == "shatter" else "shatter"
            if mode == "restore":
                state["completed"] = level
        else:
            if len(data.actions) > 1200 or any(type(a) is not list for a in data.actions):
                invalid()
            start = economy.canonical(game, level, mode, data.ticket)
            evidence = economy.SubmittedRound(id=data.ticket, actions=data.actions, sound=False)
            result = economy.apply_actions(game, start, evidence, 0)
            if not result["won"]:
                invalid()
            crystals = state["crystals"]
            reward = economy.award(state, result)
            key = clear_id(game, level, "complete" if reward["first"] else "record-"+mode)
            delta = {"coins": reward["coins"], "crystals": state["crystals"]-crystals}
        with store.transaction() as db:
            if read(db, account, game) != prior:
                conflict("Round replaced or already settled")
            guard(db, account, game)
            if any(delta.values()):
                balance = store.balances(db, account)
                if any(balance[k]+n < 0 for k,n in delta.items()):
                    conflict("Missing verified inventory")
                if not db.execute("""INSERT INTO ledger VALUES(?,?,?,?)
                        ON CONFLICT DO NOTHING""", (account, key, game, encode(delta))).rowcount:
                    conflict("Already rewarded")
            version = None
            if data.checkpoint:
                from .service import pack
                snapshot = data.checkpoint.snapshot
                if game != "mosaics" or snapshot.get("id") != level:
                    invalid()
                current = db.execute("""SELECT version,highest FROM saves WHERE owner=? AND game=?
                    ORDER BY version DESC LIMIT 1""", (account, game)).fetchone() or (0, 0)
                if data.checkpoint.expected != current[0]:
                    conflict("Cloud checkpoint changed")
                version = current[0]+1
                body = pack(dict(format="stage2-trace-v1", snapshot=snapshot,
                                 trace=[], phase=None, ticket=None))
                db.execute("INSERT INTO saves VALUES(?,?,?,?,?)",
                           (account, game, version, body, max(level,current[1])))
            db.execute("UPDATE verified_runs SET ticket='',state=? WHERE owner=? AND game=?",
                       (encode(state), account, game))
        return {"completed": state["completed"], "awarded": delta, "version": version}
