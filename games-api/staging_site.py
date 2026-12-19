"""Assemble the approved gateway, games and account API on one origin."""
from html import escape
import re
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, PlainTextResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from app import create_app
from legal import ADDRESS_PLACEHOLDER, LIVE_PRIVACY_VERSION, LIVE_TERMS_VERSION, business_address

ROOT = Path(__file__).resolve().parents[1]


def create_staging_site(database_url, origin, send_mail, *, checkout_provider=None,
                        testing=False, verified_timing=False, timing_clock=None, legal_address=None, production=False, privacy_provider_notice=None):
    legal_address = business_address(legal_address)
    if production and (not legal_address or not (privacy_provider_notice or "").strip()):
        raise ValueError("Approved trader address and provider privacy notice required")
    site = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @site.get("/", include_in_schema=False)
    def welcome():
        return RedirectResponse("/platform-preview/", status_code=307)

    def legal_page(document):
        template = (ROOT / "platform-preview" / document).read_text(encoding="utf-8")
        address = escape(legal_address).replace("\n", "<br>") if legal_address else ADDRESS_PLACEHOLDER
        if production:
            template = production_legal(document, template, privacy_provider_notice)
        return HTMLResponse(template.replace(ADDRESS_PLACEHOLDER, address),
                            headers={"Cache-Control": "no-store"})

    @site.get("/platform-preview/terms.html", include_in_schema=False)
    def terms():
        return legal_page("terms.html")

    @site.get("/platform-preview/privacy.html", include_in_schema=False)
    def privacy():
        return legal_page("privacy.html")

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
        if production and request.method in {"GET", "HEAD"}:
            document = {"/platform-preview": "index.html",
                        "/platform-preview/": "index.html"}.get(request.url.path)
            if request.url.path.startswith("/platform-preview/"):
                name = request.url.path.removeprefix("/platform-preview/")
                if name in {"index.html", "account.html", "my-games.html", "profile.html", "memory.html", "treasures.html"}:
                    document = name
            if document:
                rendered = production_page((ROOT / "platform-preview" / document).read_text(encoding="utf-8"))
                return HTMLResponse(rendered if request.method == "GET" else "",
                                    headers={"Cache-Control": "no-store"})
            if path in {"launch-candidate/index.html", "launch-candidate/memory.html", "launch-candidate/treasures.html"} and path != request.url.path:
                rendered = production_page((ROOT / "preview-500" / path).read_text(encoding="utf-8"))
                return HTMLResponse(rendered if request.method == "GET" else "",
                                    headers={"Cache-Control": "no-store"})
        return await call_next(request)

    site.mount("/games-api", create_app(
        database_url, origin, send_mail, testing=testing, checkout_provider=checkout_provider,
        verified_timing=testing and verified_timing, timing_clock=timing_clock, legal_address=legal_address or "", production=production,
    ))
    site.mount("/platform-preview", StaticFiles(directory=ROOT / "platform-preview", html=True))
    site.mount("/preview-500", StaticFiles(directory=ROOT / "preview-500", html=True))
    return site


def production_page(html):
    html = re.sub(r"<body(?=[\s>])", "<body data-release-mode=\"production\"", html, count=1)
    html = re.sub(r'<p class="(?:demo|note)">[^<]*</p>', lambda match:
                  '<p class="demo" hidden></p>' if 'class="demo"' in match.group() else '', html)
    for old, new in (
        ("Mystic Games · 500-Level Preview", "Mystic Games"),
        ("MYSTIC GAMES · 500-LEVEL PREVIEW", "Mystic Games"),
        ("Mystic Games · 500-level preview", "Mystic Games"),
        ("Mystic Games · Candidate", "Mystic Games"),
        ("500-level preview", "Mystic Games"),
        ("<small>Design preview</small>", "<small></small>"),
        ("Preview sign-in", "Sign in"),
        ("Terms &amp; Conditions (draft)", "Terms &amp; Conditions"),
        ("Sandbox only. Upgrades and owned sanctuaries include 500 levels.",
         "Upgrades and owned sanctuaries include 500 levels."),
    ):
        html = html.replace(old, new)
    html = html.replace('<div class="library-grid">', '<div class="library-grid" hidden>')
    # The account and library scripts use this element for live status and errors.
    return html.replace('<p class="demo" hidden></p>', '<p class="demo"></p>')


def production_legal(document, html, providers):
    html = html.replace("Mystic Games preview", "Mystic Games")
    html = re.sub(r'<small>[^<]*</small>', '', html, count=1)
    version = LIVE_TERMS_VERSION if document == "terms.html" else LIVE_PRIVACY_VERSION
    html = re.sub(r'<p class="promise">[^<]*</p>', f'<p class="promise">Version {version}</p>', html, count=1)
    if document == "terms.html":
        html = html.replace("Payments are processed through Stripe.",
                            "Games are sold through Link. Stripe is the merchant of record and handles payment, "
                            "tax calculation and receipts. GBP prices include applicable tax. Checkout shows "
                            "your final amount and currency before payment. For payment help or refunds, use "
                            "Link support at https://support.link.com/topics/sold-through-link. "
                            "Mystic Games provides game access and product support.")
        refund = (
            "Your statutory rights apply, including if digital content is faulty, misdescribed or not supplied. "
            "Consumers normally have 14 days to cancel an online purchase. "
            "Where the law allows, if you expressly ask us to supply digital content immediately and acknowledge "
            "the loss of your 14-day change-of-mind cancellation right, that right ends when supply begins. "
            "We consider other refund requests individually. Link may also issue refunds. For game support email support@lumealuminaries.com. After a full refund "
            "we remove paid access covered by the refunded purchase, including a complimentary sanctuary tied to "
            "a refunded upgrade. Your free gameplay, saved progress, earned rewards and independently obtained "
            "access are preserved. We provide a durable purchase confirmation. Where the required consent or "
            "confirmation was not obtained, applicable cancellation rights remain."
        )
        html = re.sub(r'(<h2>4\. Cancellation and refunds</h2>)<p>.*?</p>', lambda m:
                      m[1] + '<p>' + refund + '</p>', html, count=1, flags=re.S)
        return re.sub(r'<h2>Preview status</h2><p>.*?</p>', '', html, count=1, flags=re.S)
    html = html.replace("Stripe collects payment details on its checkout page.",
                        "We send Stripe the order and player references, product information and price. "
                        "Stripe collects billing and payment details as merchant of record. Link provides "
                        "receipts and transaction support. We record the payment amount, currency, tax "
                        "and refund or dispute references for fulfilment and reconciliation.")
    profile = ("Account and game data are kept until you delete your account. We normally keep "
               "necessary purchase and accounting records for six years, subject to statutory requirements, and "
               "support correspondence for twelve months after the issue is resolved. Limited records may be "
               "retained longer where required by law or to resolve a dispute. If account deletion is blocked "
               "by an open or disputed order, contact support@lumealuminaries.com.")
    html = html.replace("The proposed lawful basis", "The lawful basis").replace("Proposed bases", "The bases")
    html = html.replace("The proposed basis", "The basis")
    html = re.sub(r'(<h2>What we use and why</h2>)', r'\1<p>You can optionally add a display name and choose a preset avatar to personalise your game profile.</p>', html, count=1)
    html = re.sub(r'(<h2>Who receives information</h2>\s*)<p>.*?</p>', lambda m:
                  m[1] + '<p>' + escape(providers).replace("\n", "<br>") + '</p>', html, count=1, flags=re.S)
    html = re.sub(r'<p>The final retention periods.*?</p>', '<p>' + profile + '</p>', html, count=1, flags=re.S)
    return re.sub(r'<p>Staging is for approved testers.*?</p>', '', html, count=1, flags=re.S)
