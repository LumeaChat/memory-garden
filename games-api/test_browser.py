"""Opt-in mobile browser check with disposable accounts and injected mail."""
import os
import socket
import subprocess
from pathlib import Path
from threading import Thread

import pytest
import uvicorn
from fastapi import HTTPException
from fastapi.responses import RedirectResponse
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app import EconomySave, make_engine
from commerce import Ownership
from economy import blank

from local_site import create_site
from test_commerce import FakeCheckout, signed_event
from test_timing import Clock

PLAYWRIGHT = os.environ.get("MYSTIC_TEST_PLAYWRIGHT")
pytestmark = pytest.mark.skipif(not PLAYWRIGHT, reason="Set MYSTIC_TEST_PLAYWRIGHT to run the browser flow")


@pytest.mark.parametrize("flow", ["browser-public-shop.cjs", "browser-navigation.cjs", "browser-flow.cjs", "browser-guest.cjs", "browser-saves.cjs", "browser-commerce.cjs", "browser-timing.cjs", "browser-profile.cjs"])
def test_staging_flows(tmp_path, flow):
    inbox = []
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
        origin = f"http://127.0.0.1:{port}"
        provider = FakeCheckout() if flow in ("browser-commerce.cjs", "browser-guest.cjs", "browser-navigation.cjs", "browser-public-shop.cjs") else None
        clock = Clock() if flow == "browser-timing.cjs" else None
        database_url = "sqlite:///" + str(tmp_path / "browser.db")
        site = create_site(database_url, origin,
                           lambda *message: inbox.append(message), checkout_provider=provider,
                           verified_timing=clock is not None, timing_clock=clock)

        @site.get("/fixture-inbox")
        def fake_inbox(email: str | None = None):
            return next(({"link": message[2]} for message in reversed(inbox)
                         if email is None or message[0] == email), {})

        if provider:
            @site.post("/fixture-checkout/{session_id}")
            def fake_payment(session_id: str):
                if session_id not in provider.sessions:
                    raise HTTPException(404)
                checkout = provider.pay({"id": session_id.removeprefix("cs_test_")})
                with TestClient(site, base_url=origin) as webhook:
                    response = signed_event(webhook, checkout, event_id="evt_" + session_id, prefix="/games-api")
                assert response.status_code == 200
                return RedirectResponse("/platform-preview/my-games.html?checkout=returned#order=" + checkout["client_reference_id"], status_code=303)

            @site.post("/fixture-progress/{player}/{game}/{world}")
            def seed_progress(player: str, game: str, world: str, crystals: int | None = None):
                with Session(make_engine(database_url, testing=True)) as db:
                    if not db.get(Ownership, (player, game, world)):
                        raise HTTPException(403)
                    row = db.get(EconomySave, (player, game, world))
                    if row is None:
                        row = EconomySave(player_id=player, game=game, sanctuary=world, revision=0,
                                          mutation="fixture", request_hash="fixture", state=blank())
                        db.add(row)
                    if crystals is None:
                        row.state = {**row.state, "completed":499, "cards":[25,75,150,250,375]}
                    elif world == "life" and 0 <= crystals <= 10:
                        row.state = {**row.state, "crystals":crystals}
                    else:
                        raise HTTPException(422)
                    db.commit()
                return {"ok":True}

        if clock:
            @site.post("/fixture-advance-clock")
            def advance_clock(milliseconds: int):
                clock.advance(milliseconds)
                return {"ok": True}

        server = uvicorn.Server(uvicorn.Config(site, host="127.0.0.1", port=port,
                                              access_log=False, log_level="warning"))
        thread = Thread(target=server.run, kwargs={"sockets": [listener]}, daemon=True)
        thread.start()
        try:
            subprocess.run(["node", str(Path(__file__).with_name(flow)), origin],
                           check=True, timeout=150)
        finally:
            server.should_exit = True
            thread.join(timeout=10)
