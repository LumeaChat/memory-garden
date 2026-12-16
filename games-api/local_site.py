"""Loopback-only site assembly for browser tests with injected fake mail."""
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app import create_app

ROOT = Path(__file__).resolve().parents[1]


def create_site(database_url, origin, send_mail, *, checkout_provider=None, verified_timing=False, timing_clock=None):
    site = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    site.mount("/games-api", create_app(database_url, origin, send_mail, testing=True, checkout_provider=checkout_provider,
                                     verified_timing=verified_timing, timing_clock=timing_clock))
    site.mount("/platform-preview", StaticFiles(directory=ROOT / "platform-preview", html=True))
    site.mount("/preview-500", StaticFiles(directory=ROOT / "preview-500", html=True))
    return site
