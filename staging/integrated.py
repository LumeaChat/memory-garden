"""Private rehearsal against the pinned Mystic account package, no JWT fallback."""
from fastapi import Depends, FastAPI, Header, Request, Response
from sqlalchemy.engine import URL

from . import rewards, cloud
from .postgres import DATABASE, Postgres
from .service import digest, install_routes

HOST = "games.lumealuminaries.com"
ORIGIN = "https://" + HOST
ACCOUNT_PATHS = {"/games-api/" + name for name in
                 ("register", "verify", "login", "logout", "me")}


def candidate(socket, account_factory, capture_mail, *, fixture=None):
    if fixture is not None:
        from test_commerce import FakeCheckout
        if type(fixture) is not FakeCheckout:
            raise ValueError("Synthetic checkout only")
    store = Postgres(socket)
    url = URL.create("postgresql+psycopg", username="mystic_identity", database=DATABASE,
                     query={"host": str(store.socket), "port": "5432"})
    accounts = account_factory(str(url), ORIGIN, capture_mail, checkout_provider=fixture,
                               legal_address="1 Example Street, Test Town, UK")
    player = accounts.state.mystic_player

    def owner(account=Depends(player)):
        return "player:" + digest("mystic-stage2/" + account.id)

    def proof(x_mystic_guest: str = Header(min_length=32, max_length=128)):
        return x_mystic_guest

    stage = FastAPI(docs_url=None, redoc_url=None, openapi_url=None,
                    dependencies=[Depends(player)])
    install_routes(stage, store, owner, proof)
    rewards.install(stage, owner, player, socket)

    @stage.get("/access/{game}")
    def access(game: str, subject=Depends(player)):
        from .access import ownership
        return {"owned": (game, "life") in ownership(subject)}
    cloud.install(stage, owner, player, socket)
    cloud.install_trades(stage, owner, socket)
    accounts.mount("/stage2", stage)
    games = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    games.mount("/games-api", accounts)
    from pathlib import Path
    import economy
    from . import release
    release.install(games, Path(economy.__file__).resolve().parents[1])

    @games.middleware("http")
    async def restrict(request: Request, call_next):
        path = request.scope["path"]
        if request.url.scheme != "https" or request.headers.getlist("host") != [HOST]:
            return Response(status_code=403)
        if path.startswith("/games-api/stage2/"):
            if request.headers.getlist("x-mystic-stage") != ["2"]:
                return Response(status_code=403)
        elif path == "/games-api/profile" and request.method=="GET":
            pass
        elif fixture is not None and path in {
            "/games-api/commerce"+suffix for suffix in
            ("", "/checkout", "/cancel", "/claim", "/webhook")
        }:
            pass
        elif path not in ACCOUNT_PATHS and (path.startswith("/games-api") or request.method != "GET"):
            return Response(status_code=404)
        if request.method != "GET":
            if path != "/games-api/commerce/webhook" and request.headers.getlist("origin") != [ORIGIN]:
                return Response(status_code=403)
            length = request.headers.get("content-length", "")
            if not length.isdecimal() or len(length) > 7 or int(length) > 2097152:
                return Response(status_code=413)
        return await call_next(request)

    return games
