import shutil
import tempfile
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException
from fastapi.testclient import TestClient

from .migration import canonical_net, clear_id, mosaic_slot, reconcile
from .service import AUDIENCE, GAMES, Store, create_app, digest, encode

ISSUER = "https://identity.invalid"
SOURCE = "mystic-launch-candidate-v1"


def bearer(token):
    return {"Authorization": "Bearer " + token}


class Staging(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.key = rsa.generate_private_key(public_exponent=65537, key_size=2048)

    def signed(self, **overrides):
        now = int(time.time())
        claims = dict(iss=ISSUER, aud=AUDIENCE, sub="alice", iat=now,
                      exp=now+300, email_verified=True)
        return bearer(jwt.encode(claims | overrides, self.key, algorithm="RS256"))

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.store = Store(self.root)
        self.client = TestClient(create_app(self.root, ISSUER, self.key.public_key()))
        self.addCleanup(self.client.close)
        self.owner = "player:" + digest(encode([ISSUER, "alice"]))
        self.alice = self.signed()
        self.bob = self.signed(sub="bob")
        self.proof = self.client.post("/guest").json()["proof"]
        self.link = dict(proof=self.proof, confirm=True)

    def upload(self, source=SOURCE, **snapshot):
        return self.client.post("/guest/memory", headers=bearer(self.proof),
                                json=dict(source=source, snapshot=snapshot))

    def test_auth(self):
        for headers in [{}, bearer(self.proof), self.signed(email_verified=False),
                        self.signed(aud="production"), self.signed(iss="another"),
                        self.signed(exp=1)]:
            self.assertEqual(self.client.get("/wallet/memory", headers=headers).status_code, 401)
        self.assertEqual(self.client.post("/wallet/memory", headers=self.alice).status_code, 405)

    def test_developer(self):
        for source in ["mystic-preview-500:developer", "mystic-isolated-test-v1",
                       "mtDevelopmentJourney1Test", "mtRelaxed1"]:
            self.assertEqual(self.upload(source).status_code, 403)
        for flag in ["testPaid", "finishLevel", "fixture", "testFunds"]:
            self.assertEqual(self.upload(state=[{flag: True}]).status_code, 403)

    def test_link(self):
        for added in [True, False]:
            self.assertEqual(self.upload(coins=9999).json()["added"], added)
        for headers, status in [(self.alice, 200), (self.alice, 200), (self.bob, 403)]:
            self.assertEqual(self.client.post("/link", headers=headers, json=self.link).status_code, status)
        self.assertEqual(self.upload().status_code, 403)
        self.assertEqual(self.client.get("/evidence/memory", headers=self.bob).json(), [])
        entry, = self.client.get("/evidence/memory", headers=self.alice).json()
        choice = dict(source=SOURCE, fingerprint=entry["fingerprint"], highest=100, expected=0, confirm=True)
        self.assertEqual(self.client.post("/adopt/memory", headers=self.bob, json=choice).status_code, 404)
        for duplicate in [False, True]:
            result = self.client.post("/adopt/memory", headers=self.alice, json=choice)
            self.assertEqual(result.json(), dict(version=1, duplicate=duplicate))
        self.assertEqual(self.client.get("/wallet/memory", headers=self.alice).json()["coins"], 0)

    def test_conflicts(self):
        path = "/saves/mosaics"
        def write(**data):
            return self.client.put(path, headers=self.alice, json=data)
        data = dict(expected=0, highest=110, progress={"level": 110})
        self.assertEqual(write(**data, owner="bob").status_code, 422)
        self.assertEqual(write(**data).status_code, 200)
        self.assertEqual(write(**data).status_code, 409)
        self.assertEqual(write(expected=1, highest=6, progress={"level": 6}).json()["highest"], 110)
        self.assertTrue(self.client.get(path, headers=self.alice).json()["entitlement_review"])
        self.assertEqual(self.client.get(path+"?version=1", headers=self.alice).json()["progress"], data["progress"])
        self.assertEqual(self.client.get(path, headers=self.bob).json()["version"], 0)
        self.assertEqual(self.client.get("/saves/memory", headers=self.alice).json()["version"], 0)

    def test_opening(self):
        for source in [SOURCE, "mystic-preview-500:player"]:
            self.upload(source, wallet={"coins": 1000})
        self.client.post("/link", headers=self.alice, json=self.link).raise_for_status()
        a, b = self.client.get("/evidence/memory", headers=self.alice).json()
        receipt = clear_id("memory", 2, "complete")
        def opening(row, key=receipt):
            return reconcile(self.store, self.owner, "memory", row["source"], row["fingerprint"],
                             verified_net=dict(coins=8, crystals=2, lift=1),
                             verified_rights=dict(unlocked=["forest"], spent=10, purchases=["p"]),
                             verified_clears=iter([key, key]))
        with self.assertRaises(ValueError):
            opening(a, "invalid")
        self.assertTrue(opening(a))
        self.assertFalse(opening(a))
        with self.assertRaises(HTTPException):
            opening(b)
        self.assertFalse(self.store.post_verified(self.owner, "memory", receipt, {"coins": 10}))
        for game in GAMES:
            wallet = self.client.get("/wallet/"+game, headers=self.alice).json()
            self.assertEqual((wallet["coins"], wallet["crystals"], wallet["lift"]), (8, 2, 1))

    def test_aliases(self):
        net = {"Golden Gems": 4, "Mystic Coins": 4, "Rare Gems": 2, "Rare Crystals": 2}
        self.assertEqual(canonical_net(net), {"coins": 4, "crystals": 2})
        with self.assertRaises(HTTPException):
            canonical_net(net | {"coins": 3})

    def test_routes(self):
        self.assertEqual(mosaic_slot(1, "other"), "1")
        self.assertEqual(mosaic_slot(80, "daisy-original"), "daisy-5")
        with self.assertRaises(ValueError):
            mosaic_slot(6, None)
        for level, added in [(7, True), (85, False)]:
            key = clear_id("mosaics", mosaic_slot(level, "turtle"), "restore")
            self.assertEqual(self.store.post_verified(self.owner, "mosaics", key, {"coins": 3}), added)

    def test_atomic_and_restore(self):
        self.store.post_verified(self.owner, "memory", "credit", {"coins": 10})
        backup = self.root / "backup"
        self.store.backup(backup)
        def spend(key):
            try:
                return self.store.post_verified(self.owner, "treasures", key, {"coins": -7, "blast": 1})
            except HTTPException as error:
                self.assertEqual(error.status_code, 409)
                return False
        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(spend, ["a", "b"])), 1)
        wallet = self.client.get("/wallet/mosaics", headers=self.alice).json()
        self.assertEqual((wallet["coins"], wallet["blast"]), (3, 1))
        restored = Store(self.root / "restored")
        shutil.copyfile(backup, restored.path)
        with restored.transaction() as db:
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone(), ("ok",))
            self.assertEqual(restored.balances(db, self.owner)["coins"], 10)
