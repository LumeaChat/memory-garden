"""Standalone Mystic Games staging service. No Lumea settings or browser authority."""
import hashlib
import json
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Annotated, Literal

import jwt
from cryptography.hazmat.primitives.asymmetric.rsa import RSAPublicKey
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field, SecretStr

Game = Literal["memory", "treasures", "mosaics"]
GAMES = {"memory", "treasures", "mosaics"}
SOURCES = {
    "memory-garden-v1": {"memory"},
    "memory-free-preview-v1": {"memory"},
    "mystic-free-tree-v1": {"memory", "treasures"},
    "mystic-launch-candidate-v1": {"memory", "treasures"},
    "mystic-preview-500:player": {"memory", "treasures"},
    "mystic-preview-500:guest": {"memory", "treasures"},
    "mtDevelopmentJourney1Player": {"mosaics"},
}
AUDIENCE = "mystic-games-staging"
ASSETS = {"coins", "crystals", "lift", "recall", "carpet", "blast"}
SCHEMA = """
CREATE TABLE IF NOT EXISTS guests(
 proof TEXT PRIMARY KEY, expires INTEGER NOT NULL, owner TEXT);
CREATE TABLE IF NOT EXISTS evidence(
 proof TEXT, game TEXT, source TEXT, fingerprint TEXT, body TEXT NOT NULL,
 PRIMARY KEY(proof,game,source,fingerprint));
CREATE TABLE IF NOT EXISTS saves(
 owner TEXT, game TEXT, version INTEGER, body TEXT NOT NULL, highest INTEGER,
 PRIMARY KEY(owner,game,version));
CREATE TABLE IF NOT EXISTS adoptions(
 owner TEXT, game TEXT, fingerprint TEXT, version INTEGER, PRIMARY KEY(owner,game,fingerprint));
CREATE TABLE IF NOT EXISTS openings(
 owner TEXT, game TEXT, record TEXT NOT NULL, PRIMARY KEY(owner,game));
CREATE TABLE IF NOT EXISTS ledger(
 owner TEXT, receipt TEXT, game TEXT, changes TEXT NOT NULL,
 PRIMARY KEY(owner,receipt));
"""


def encode(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def conflict(message):
    raise HTTPException(409, message)


class Store:
    def __init__(self, directory):
        root = Path(directory).resolve()
        root.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.path = root / "mystic-staging.sqlite3"
        with self.transaction() as db:
            db.executescript(SCHEMA)

    @contextmanager
    def transaction(self):
        db = sqlite3.connect(self.path, isolation_level=None)
        try:
            db.execute("BEGIN IMMEDIATE")
            yield db
            db.commit()
        except BaseException:
            db.rollback()
            raise
        finally:
            db.close()

    def backup(self, target):
        # Offline, prior to import. Never overwrite an earlier backup.
        Path(target).touch(mode=0o600, exist_ok=False)
        src, dst = sqlite3.connect(self.path), sqlite3.connect(target)
        try:
            src.backup(dst)
        finally:
            dst.close()
            src.close()

    @staticmethod
    def balances(db, owner):
        result = dict.fromkeys(ASSETS, 0)
        for (changes,) in db.execute("SELECT changes FROM ledger WHERE owner=?", (owner,)):
            for asset, delta in json.loads(changes).items():
                result[asset] += delta
        return result

    def post_verified(self, owner, game, receipt, changes):
        """Internal only. Caller must verify the event and derive its canonical receipt."""
        if (game not in GAMES or not owner.startswith("player:") or not receipt
                or not changes or not changes.keys() <= ASSETS
                or any(type(n) is not int or abs(n) > 10**9 for n in changes.values())):
            raise ValueError("Invalid trusted posting")
        with self.transaction() as db:
            prior = db.execute("SELECT game,changes FROM ledger WHERE owner=? AND receipt=?",
                               (owner, receipt)).fetchone()
            if prior:
                if prior == (game, "{}"):
                    return False  # Imported first-clear already included in net.
                if prior != (game, encode(changes)):
                    conflict("Receipt already used for a different transaction")
                return False
            db.execute("INSERT INTO ledger VALUES(?,?,?,?)", (owner, receipt, game, encode(changes)))
            if min(self.balances(db, owner).values()) < 0:
                conflict("Insufficient funds")
            return True


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Evidence(Input):
    source: str
    snapshot: dict


class Save(Input):
    expected: int = Field(ge=0)
    progress: dict
    highest: int = Field(ge=1, le=1_000_000)


class Adoption(Input):
    source: str
    fingerprint: str
    confirm: Literal[True]
    expected: int = Field(ge=0)
    highest: int = Field(ge=1, le=1_000_000)


class Link(Input):
    proof: SecretStr
    confirm: Literal[True]


TEST_FLAGS = {"developer", "testPaid", "developerTest", "testAll", "finishLevel",
              "devFinishLevel", "testFunds", "fixture"}


def pack(value):
    pending = [value]
    while pending:
        item = pending.pop()
        if isinstance(item, dict):
            if any(item.get(flag) for flag in TEST_FLAGS):
                raise HTTPException(403, "Test data excluded")
            pending.extend(item.values())
        elif isinstance(item, list):
            pending.extend(item)
    try:
        body = encode(value)
    except (ValueError, RecursionError):
        raise HTTPException(422, "Invalid JSON data")
    if len(body.encode()) > 2_000_000:
        raise HTTPException(413, "Snapshot too large")
    return body


def head(db, owner, game, version=None):
    query = "SELECT version,body,highest FROM saves WHERE owner=? AND game=?"
    args = [owner, game]
    if version is not None:
        query += " AND version=?"
        args.append(version)
    row = db.execute(query+" ORDER BY version DESC LIMIT 1", args).fetchone()
    if not row:
        if version is not None:
            raise HTTPException(404, "Unknown save")
        return {"version": 0, "progress": None, "highest": 0, "entitlement_review": False}
    return {"version": row[0], "progress": json.loads(row[1]), "highest": row[2],
            "entitlement_review": row[2] > 50}


def create_app(directory, issuer, public_key):
    return build_app(Store(directory), issuer, public_key)


def build_app(store, issuer, public_key):
    if not issuer.startswith("https://") or not isinstance(public_key, RSAPublicKey) or public_key.key_size < 2048:
        raise ValueError("A dedicated staging issuer and RSA public key are required")
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    auth = HTTPBearer()

    @app.middleware("http")
    async def no_cache(request, call_next):
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        return response

    def player(credentials: Annotated[HTTPAuthorizationCredentials, Depends(auth)]):
        try:
            claims = jwt.decode(credentials.credentials, public_key, algorithms=["RS256"],
                                audience=AUDIENCE, issuer=issuer,
                                options={"require": ["exp", "iat", "sub", "email_verified"], "strict_aud": True})
            if (not claims["sub"] or claims["email_verified"] is not True
                    or claims["exp"] - claims["iat"] > 3600):
                raise ValueError()
        except (jwt.InvalidTokenError, ValueError, TypeError, OverflowError):
            raise HTTPException(401, "Verified player required")
        return "player:" + digest(encode([issuer, claims["sub"]]))

    def guest_key(credentials: Annotated[HTTPAuthorizationCredentials, Depends(auth)]):
        return credentials.credentials

    return install_routes(app, store, player, guest_key)


def install_routes(app, store, player, guest_key):
    @app.post("/guest")
    def guest():
        proof = secrets.token_urlsafe(32)
        with store.transaction() as db:
            db.execute("INSERT INTO guests VALUES(?,?,NULL)", (digest(proof), int(time.time())+1800))
        return {"proof": proof}

    @app.post("/guest/{game}")
    def stage(game: Game, data: Evidence, key=Depends(guest_key)):
        if game not in SOURCES.get(data.source, ()):
            raise HTTPException(403, "Player sources only")
        proof, body = digest(key), pack(data.snapshot)
        with store.transaction() as db:
            if not db.execute("SELECT 1 FROM guests WHERE proof=? AND owner IS NULL AND expires>?",
                              (proof, time.time())).fetchone():
                raise HTTPException(403, "Invalid guest")
            added = db.execute("INSERT INTO evidence VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING",
                               (proof, game, data.source, digest(body), body)).rowcount
        return {"added": bool(added), "status": "unverified"}

    @app.post("/link")
    def link(data: Link, owner=Depends(player)):
        proof = digest(data.proof.get_secret_value())
        with store.transaction() as db:
            row = db.execute("SELECT owner FROM guests WHERE proof=? AND expires>?",
                             (proof, time.time())).fetchone()
            if not row or row[0] not in (None, owner):
                raise HTTPException(403, "Guest unavailable")
            db.execute("UPDATE guests SET owner=? WHERE proof=?", (owner, proof))
        return {"linked": True}

    @app.get("/evidence/{game}")
    def review(game: Game, owner=Depends(player)):
        # Overlapping versions are alternatives. Never combine financial fields
        # or use a linked snapshot to silently replace the player's save.
        with store.transaction() as db:
            rows = db.execute("""SELECT DISTINCT source,fingerprint,body FROM evidence
              JOIN guests USING(proof) WHERE owner=? AND game=?""", (owner, game))
            return [{"source": s, "fingerprint": f, "unverified": json.loads(b)} for s,f,b in rows]

    @app.post("/adopt/{game}")
    def adopt(game: Game, data: Adoption, owner=Depends(player)):
        # Only an explicit choice may promote a linked copy to a save.
        with store.transaction() as db:
            row = db.execute("""SELECT body FROM evidence JOIN guests USING(proof)
                WHERE owner=? AND game=? AND source=? AND fingerprint=?""",
                (owner, game, data.source, data.fingerprint)).fetchone()
            if not row:
                raise HTTPException(404, "Unknown snapshot")
            prior = db.execute("""SELECT version FROM adoptions
                WHERE owner=? AND game=? AND fingerprint=?""",
                (owner, game, data.fingerprint)).fetchone()
            if prior:
                return {"version": prior[0], "duplicate": True}
            current = head(db, owner, game)
            if current["version"] != data.expected:
                conflict("Compare the current save before choosing a snapshot")
            version = data.expected + 1
            db.execute("INSERT INTO saves VALUES(?,?,?,?,?)",
                       (owner, game, version, row[0], max(current["highest"], data.highest)))
            db.execute("INSERT INTO adoptions VALUES(?,?,?,?)", (owner, game, data.fingerprint, version))
            return {"version": version, "duplicate": False}

    @app.get("/saves/{game}")
    def load(game: Game, version: int | None = Query(None, ge=1, le=2**63-1), owner=Depends(player)):
        with store.transaction() as db:
            return head(db, owner, game, version)

    @app.put("/saves/{game}")
    def save(game: Game, data: Save, owner=Depends(player)):
        # Progress is private, untrusted data. It grants no access or awards.
        with store.transaction() as db:
            current = head(db, owner, game)
            if data.expected != current["version"]:
                conflict({"current": current["version"], "action": "compare saves before retrying"})
            db.execute("INSERT INTO saves VALUES(?,?,?,?,?)",
                       (owner, game, data.expected+1, pack(data.progress), max(current["highest"], data.highest)))
            return head(db, owner, game)

    @app.get("/wallet/{game}")
    def wallet(game: Game, owner=Depends(player)):
        with store.transaction() as db:
            return store.balances(db, owner)

    return app
