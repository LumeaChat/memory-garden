import os
import secrets
from concurrent.futures import ThreadPoolExecutor

import psycopg
from fastapi import HTTPException
from fastapi.testclient import TestClient

from . import test_service as base
from .postgres import DATABASE, ISSUER, OPERATOR, Postgres, candidate
from .service import digest, encode


class Database(base.Staging):
    def setUp(self):
        socket = os.environ["PGHOST"]
        self.subject = secrets.token_hex(16)
        self.store = Postgres(socket, OPERATOR)
        self.runtime = Postgres(socket)
        self.client = TestClient(candidate(socket, self.key.public_key()))
        self.addCleanup(self.client.close)
        self.owner = "player:" + digest(encode([ISSUER, self.subject]))
        self.alice = self.signed()
        self.bob = self.signed(sub="bob")
        self.proof = self.client.post("/guest").json()["proof"]
        self.link = dict(proof=self.proof, confirm=True)

    def signed(self, **overrides):
        return super().signed(**({"iss": ISSUER, "sub": self.subject} | overrides))

    def test_atomic_and_restore(self):
        # Backup is checked by check_pg.sh after the suite.
        self.store.post_verified(self.owner, "memory", "credit", {"coins": 10})
        def save(level):
            with TestClient(candidate(self.store.socket, self.key.public_key())) as client:
                return client.put("/saves/memory", headers=self.alice, json={
                    "expected": 0, "highest": level, "progress": {"level": level}}).status_code
        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sorted(pool.map(save, [6, 9])), [200, 409])
        self.assertEqual(self.client.get("/wallet/treasures", headers=self.alice).json()["coins"], 10)

    def test_role_denials(self):
        for store, statement in [
            (self.runtime, "INSERT INTO ledger VALUES ('a','b','memory','{}')"),
            (self.runtime, "DELETE FROM saves"), (self.runtime, "CREATE TABLE mystic.bad(x int)"),
            (self.store, "SELECT * FROM saves"), (self.store, "UPDATE ledger SET changes='{}'")]:
            with self.assertRaises(psycopg.errors.InsufficientPrivilege):
                with store.transaction() as db:
                    db.execute(statement)

    def test_racing_debits(self):
        self.store.post_verified(self.owner, "memory", "credit", {"coins": 10})

        def spend(receipt):
            try:
                return self.store.post_verified(self.owner, "treasures", receipt,
                                                {"coins": -7, "blast": 1})
            except HTTPException as error:
                self.assertEqual(error.status_code, 409)
                return False

        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(spend, ["first", "second"])), 1)
        wallet = self.client.get("/wallet/mosaics", headers=self.alice).json()
        self.assertEqual((wallet["coins"], wallet["blast"]), (3, 1))

    def test_revision_archive(self):
        from .cloud import archive, guard
        with self.store.transaction() as db:
            args = (db, self.owner, "memory", "cloud-v1")
            original = {"highest": 84, "spent": 10, "wallet": {"coins": 45}}
            self.assertTrue(archive(*args, 7, original))
            self.assertFalse(archive(*args, 7, original))
            with self.assertRaises(HTTPException):
                archive(*args, 7, {"highest": 2})
            self.assertTrue(archive(*args, 8, {"highest": 85}))
            with self.assertRaises(HTTPException):
                archive(*args, 6, original)
            self.assertEqual(db.execute("SELECT body FROM legacy_versions WHERE owner=? AND revision=7",
                                        (self.owner,)).fetchone()[0], encode(original))
        with Postgres(os.environ["PGHOST"], "mystic_verifier").transaction() as db:
            with self.assertRaises(HTTPException):
                guard(db, self.owner, "memory")
