"""Assemble the approved gateway, games and account API on one origin."""
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from app import create_app

ROOT = Path(__file__).resolve().parents[1]


def create_staging_site(database_url, origin, send_mail, *, checkout_provider=None,
                        testing=False, verified_timing=False, timing_clock=None):
    site = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @site.get("/", include_in_schema=False)
    def welcome():
        return RedirectResponse("/platform-preview/", status_code=307)

    site.mount("/games-api", create_app(
        database_url, origin, send_mail, testing=testing, checkout_provider=checkout_provider,
        verified_timing=testing and verified_timing, timing_clock=timing_clock,
    ))
    site.mount("/platform-preview", StaticFiles(directory=ROOT / "platform-preview", html=True))
    site.mount("/preview-500", StaticFiles(directory=ROOT / "preview-500", html=True))
    return site
