"""First-party guest route boundaries without a hosted database."""
from fastapi import FastAPI
from fastapi.testclient import TestClient

import staging_site


def test_staging_guest_requires_explicit_mode_and_has_no_developer_entry(monkeypatch):
    monkeypatch.setattr(staging_site, "create_app", lambda *args, **kwargs: FastAPI())
    site = staging_site.create_staging_site(None, "https://games.lumealuminaries.com", None)
    root = "/preview-500/launch-candidate/"
    with TestClient(site, follow_redirects=False) as client:
        for page in ("memory", "treasures"):
            assert client.get(root + page + ".html").headers["location"] == "/platform-preview/" + page + ".html"
            assert client.get(root + page + ".html?guest=1").status_code == 200
            assert client.get(root + page + ".html?account=1&game=" + page).status_code == 200
        assert client.get(root + "index.html?game=memory").headers["location"] == "/platform-preview/memory.html"
        assert client.get(root + "developer.html").status_code == 404
        assert client.get(root + "index.html?guest=1&dev=1").status_code == 404
        assert client.get("/preview-500/home.html").headers["location"] == "/platform-preview/"
