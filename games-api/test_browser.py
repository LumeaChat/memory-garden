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

from local_site import create_site
from test_commerce import FakeCheckout, signed_event

PLAYWRIGHT = os.environ.get("MYSTIC_TEST_PLAYWRIGHT")
pytestmark = pytest.mark.skipif(not PLAYWRIGHT, reason="Set MYSTIC_TEST_PLAYWRIGHT to run the browser flow")


@pytest.mark.parametrize("flow", ["browser-flow.cjs", "browser-saves.cjs", "browser-commerce.cjs"])
def test_staging_flows(tmp_path, flow):
    inbox = []
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
        origin = f"http://127.0.0.1:{port}"
        provider = FakeCheckout() if flow == "browser-commerce.cjs" else None
        site = create_site("sqlite:///" + str(tmp_path / "browser.db"), origin,
                           lambda *message: inbox.append(message), checkout_provider=provider)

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
                return RedirectResponse("/platform-preview/my-games.html?checkout=returned", status_code=303)

        server = uvicorn.Server(uvicorn.Config(site, host="127.0.0.1", port=port,
                                              access_log=False, log_level="warning"))
        thread = Thread(target=server.run, kwargs={"sockets": [listener]}, daemon=True)
        thread.start()
        try:
            subprocess.run(["node", str(Path(__file__).with_name(flow)), origin],
                           check=True, timeout=100)
        finally:
            server.should_exit = True
            thread.join(timeout=10)
