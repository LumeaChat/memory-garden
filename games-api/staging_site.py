"""Assemble the approved gateway, games and account API on one origin."""
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import PlainTextResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from app import create_app

ROOT = Path(__file__).resolve().parents[1]


def create_staging_site(database_url, origin, send_mail, *, checkout_provider=None,
                        testing=False, verified_timing=False, timing_clock=None):
    site = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @site.get("/", include_in_schema=False)
    def welcome():
        return RedirectResponse("/platform-preview/", status_code=307)

    @site.middleware("http")
    async def game_entry(request: Request, call_next):
        path = request.url.path.removeprefix("/preview-500/")
        if path != request.url.path and (path.endswith(".html") or not path or path == "launch-candidate/"):
            params = request.query_params
            if params.get("dev") == "1" or path == "launch-candidate/developer.html":
                if not testing:
                    return PlainTextResponse("Not found", status_code=404)
            elif path in ("launch-candidate/index.html", "launch-candidate/memory.html",
                          "launch-candidate/treasures.html"):
                if params.get("guest") != "1" and params.get("account") != "1":
                    game = path.removeprefix("launch-candidate/").removesuffix(".html")
                    if game == "index":
                        game = params.get("game")
                    page = game + ".html" if game in ("memory", "treasures") else ""
                    return RedirectResponse("/platform-preview/" + page, status_code=307)
            else:
                return RedirectResponse("/platform-preview/", status_code=307)
        return await call_next(request)

    site.mount("/games-api", create_app(
        database_url, origin, send_mail, testing=testing, checkout_provider=checkout_provider,
        verified_timing=testing and verified_timing, timing_clock=timing_clock,
    ))
    site.mount("/platform-preview", StaticFiles(directory=ROOT / "platform-preview", html=True))
    site.mount("/preview-500", StaticFiles(directory=ROOT / "preview-500", html=True))
    return site
