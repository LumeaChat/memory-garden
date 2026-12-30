"""Loopback rehearsal only. No environment, production URLs or cookie fallback."""
from contextlib import contextmanager
from pathlib import Path
from threading import BoundedSemaphore

import psycopg
from fastapi import HTTPException

from .service import Store, build_app

DATABASE = "mystic_stage2"
ISSUER = "https://stage2.identity.invalid"
RUNTIME = "mystic_api"
OPERATOR = "mystic_events"


class Statements:
    def __init__(self, connection):
        self.connection = connection

    def execute(self, query, args=()):
        # Only the foundation's fixed SQL literals use qmark parameters.
        return self.connection.execute(query.replace("?", "%s"), args)


class Postgres(Store):
    slots = BoundedSemaphore(2)

    def __init__(self, socket, role=RUNTIME):
        if role not in (RUNTIME, OPERATOR, "mystic_verifier"):
            raise ValueError("Unexpected game role")
        self.socket = Path(socket).resolve(strict=True)
        if not self.socket.is_dir() or self.socket.stat().st_mode & 0o077:
            raise ValueError("Private disposable socket directory required")
        self.role = role

    @contextmanager
    def transaction(self):
        if not self.slots.acquire(timeout=1):
            raise HTTPException(503, "Staging busy")
        try:
            with psycopg.connect(host=str(self.socket), port=5432, user=self.role,
                                 dbname=DATABASE, connect_timeout=3,
                                 options="-c search_path=pg_catalog,mystic -c statement_timeout=3000") as db:
                # Match SQLite's single-writer semantics across processes.
                db.execute("SELECT pg_advisory_xact_lock(128019, 2)")
                yield Statements(db)
        except psycopg.OperationalError:
            raise HTTPException(503, "Staging unavailable") from None
        finally:
            self.slots.release()

    def backup(self, target):
        raise NotImplementedError("Use pg_dump and verify restoration in a fresh database")


def candidate(socket, public_key):
    return build_app(Postgres(socket), ISSUER, public_key)
