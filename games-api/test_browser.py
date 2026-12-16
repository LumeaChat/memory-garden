"""Opt-in mobile browser check with disposable accounts and injected mail."""
import os
import socket
import subprocess
from pathlib import Path
from threading import Thread

import pytest
import uvicorn

from local_site import create_site

PLAYWRIGHT = os.environ.get("MYSTIC_TEST_PLAYWRIGHT")
pytestmark = pytest.mark.skipif(not PLAYWRIGHT, reason="Set MYSTIC_TEST_PLAYWRIGHT to run the browser flow")


@pytest.mark.parametrize("flow", ["browser-flow.cjs", "browser-saves.cjs"])
def test_staging_flows(tmp_path, flow):
    inbox = []
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
        origin = f"http://127.0.0.1:{port}"
        site = create_site("sqlite:///" + str(tmp_path / "browser.db"), origin,
                           lambda *message: inbox.append(message))

        @site.get("/fixture-inbox")
        def fake_inbox(email: str | None = None):
            return next(({"link": message[2]} for message in reversed(inbox)
                         if email is None or message[0] == email), {})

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
