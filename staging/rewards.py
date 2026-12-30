"""Fresh staging accounts only. No client-supplied outcome or financial fields."""
import json
import subprocess
from pathlib import Path
from threading import BoundedSemaphore
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import Depends, HTTPException
from pydantic import Field

from .migration import clear_id, mosaic_slot
from .postgres import Postgres
from .service import Game, Input, conflict, encode

ROOT = Path(__file__).resolve().parents[1]
MOSAIC_WORKERS = BoundedSemaphore(1)


class Start(Input):
    level: int = Field(ge=1, le=50)
    mode: Literal["classic", "memory", "easy", "medium", "hard", "shatter", "restore"]


class Replay(Input):
    ticket: str = Field(min_length=36, max_length=36)
    actions: list[int | Annotated[list[int], Field(min_length=1, max_length=3)]] = Field(
        min_length=1, max_length=1200)


def invalid():
    raise HTTPException(422, "Unsupported or incomplete replay")


def mosaic(level, mode, actions):
    if len(actions) > 256 or any(type(n) is not int or not 0 <= n < 4 for n in actions):
        invalid()
    try:
        result = subprocess.run(
            ["node", "--max-old-space-size=128", str(ROOT / "staging/mosaic_verify.cjs")],
            cwd=ROOT / "mystic-tapestries-development",
            input=encode(dict(level=level, stage=mode, actions=actions)),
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

    @stage.post("/rounds/{game}")
    def issue(game: Game, data: Start, account=Depends(owner)):
        with store.transaction() as db:
            prior = read(db, account, game)
            state = json.loads(prior[1]) if prior else economy.blank()
            if db.execute("SELECT 1 FROM ledger WHERE owner=? AND receipt=?",
                          (account, "opening:"+game)).fetchone():
                conflict("Legacy imports require verified progress reconciliation")
            if game == "mosaics":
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
                key, delta = mosaic(level, mode, data.actions)
            finally:
                MOSAIC_WORKERS.release()
            state["phase"] = "restore" if mode == "shatter" else "shatter"
            if mode == "restore":
                state["completed"] = level
        else:
            if any(type(a) is not list for a in data.actions):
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
            if db.execute("SELECT 1 FROM ledger WHERE owner=? AND receipt=?",
                          (account, "opening:"+game)).fetchone():
                conflict("Legacy import requires review")
            if any(delta.values()):
                if not db.execute("""INSERT INTO ledger VALUES(?,?,?,?)
                        ON CONFLICT DO NOTHING""", (account, key, game, encode(delta))).rowcount:
                    conflict("Already rewarded")
            db.execute("UPDATE verified_runs SET ticket='',state=? WHERE owner=? AND game=?",
                       (encode(state), account, game))
        return {"completed": state["completed"], "awarded": delta}
