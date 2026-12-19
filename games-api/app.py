"""Isolated staging account API. No Lumea database or payment integration."""
import hashlib
import json
import os
import secrets
import time
import unicodedata
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from typing import Literal
from urllib.parse import urlsplit

import logging
from argon2 import PasswordHasher, Type
from argon2.exceptions import VerificationError, InvalidHashError
from fastapi import FastAPI, Request, Response, HTTPException, Depends, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field, StrictBool, ValidationError
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import create_engine, String, DateTime, Integer, JSON, ForeignKey, UniqueConstraint, select, delete, event
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker, Session

from save_schema import MAX_SAVE_BYTES, Memory, SaveWrite
import economy
from legal import LIVE_PRIVACY_VERSION, LIVE_TERMS_VERSION, PRIVACY_VERSION, TERMS_VERSION, business_address

COOKIE = "__Host-mystic_session"
PH = PasswordHasher(type=Type.ID)
DUMMY = PH.hash(secrets.token_urlsafe(32))
GAMES = ("memory", "treasures")

def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

class Base(DeclarativeBase):
    pass

class Player(Base):
    __tablename__ = "mystic_players"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True)
    password: Mapped[str] = mapped_column(String(512))
    verified_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

class TermsAcceptance(Base):
    __tablename__ = "mystic_terms_acceptances"
    player_id: Mapped[str] = mapped_column(ForeignKey("mystic_players.id", ondelete="CASCADE"), primary_key=True)
    terms_version: Mapped[str] = mapped_column(String(48), primary_key=True)
    privacy_version: Mapped[str] = mapped_column(String(48))
    accepted_at: Mapped[datetime] = mapped_column(DateTime)


class Ticket(Base):
    __tablename__ = "mystic_tickets"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    player_id: Mapped[str] = mapped_column(ForeignKey("mystic_players.id", ondelete="CASCADE"), index=True)
    purpose: Mapped[str] = mapped_column(String(20))
    expires: Mapped[datetime] = mapped_column(DateTime)

class PlayerProfile(Base):
    __tablename__ = "mystic_player_profiles"
    player_id: Mapped[str] = mapped_column(ForeignKey("mystic_players.id", ondelete="CASCADE"), primary_key=True)
    display_name: Mapped[str] = mapped_column(String(40))
    avatar_id: Mapped[str | None] = mapped_column(String(12))


class PendingEmail(Base):
    __tablename__ = "mystic_pending_emails"
    token_hash: Mapped[str] = mapped_column(ForeignKey("mystic_tickets.token_hash", ondelete="CASCADE"), primary_key=True)
    email: Mapped[str] = mapped_column(String(320))


AVATARS = tuple(f"avatar-{number:02d}" for number in range(1, 17))


class Library(Base):
    __tablename__ = "mystic_library"
    __table_args__ = (UniqueConstraint("player_id", "game"),)
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    player_id: Mapped[str] = mapped_column(ForeignKey("mystic_players.id", ondelete="CASCADE"), index=True)
    game: Mapped[str] = mapped_column(String(20))

class CloudSave(Base):
    __tablename__ = "mystic_cloud_saves"
    player_id: Mapped[str] = mapped_column(ForeignKey("mystic_players.id", ondelete="CASCADE"), primary_key=True)
    game: Mapped[str] = mapped_column(String(20), primary_key=True)
    revision: Mapped[int] = mapped_column(Integer)
    mutation: Mapped[str] = mapped_column(String(36))
    data: Mapped[dict] = mapped_column(JSON)


class EconomySave(Base):
    __tablename__ = "mystic_economy_saves"
    player_id: Mapped[str] = mapped_column(ForeignKey("mystic_players.id", ondelete="CASCADE"), primary_key=True)
    game: Mapped[str] = mapped_column(String(20), primary_key=True)
    sanctuary: Mapped[str] = mapped_column(String(20), primary_key=True)
    revision: Mapped[int] = mapped_column(Integer)
    mutation: Mapped[str] = mapped_column(String(36))
    request_hash: Mapped[str] = mapped_column(String(64))
    state: Mapped[dict] = mapped_column(JSON)


class EconomyEvent(Base):
    __tablename__ = "mystic_economy_events"
    player_id: Mapped[str] = mapped_column(ForeignKey("mystic_players.id", ondelete="CASCADE"), primary_key=True)
    game: Mapped[str] = mapped_column(String(20), primary_key=True)
    sanctuary: Mapped[str] = mapped_column(String(20), primary_key=True)
    revision: Mapped[int] = mapped_column(Integer, primary_key=True)
    operation: Mapped[str] = mapped_column(String(16))
    coins: Mapped[int] = mapped_column(Integer)
    crystals: Mapped[int] = mapped_column(Integer)
    detail: Mapped[dict] = mapped_column(JSON)


class RateLimit(Base):
    __tablename__ = "mystic_rate_limits"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    count: Mapped[int] = mapped_column(Integer)
    expires: Mapped[datetime] = mapped_column(DateTime, index=True)


def validated_display_name(value: str) -> str:
    name = value.strip()
    if any(unicodedata.category(char).startswith("C") for char in name):
        raise HTTPException(422, "Enter a plain display name.")
    return name


AccountIntent = Literal["upgrade", "buy-memory", "buy-treasures", "buy-both"]


class Credentials(BaseModel):
    display_name: str = Field(default="", max_length=40)
    avatar_id: Literal[*AVATARS] | None = None
    terms_accepted: StrictBool
    terms_version: str = Field(max_length=48)
    email: EmailStr
    game: Literal["memory", "treasures"] | None = None
    intent: AccountIntent | None = None
    password: str = Field(min_length=12, max_length=128)

class Login(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

class EmailOnly(BaseModel):
    email: EmailStr
    game: Literal["memory", "treasures"] | None = None
    intent: AccountIntent | None = None

class TokenOnly(BaseModel):
    token: str = Field(min_length=32, max_length=128)

class Reset(TokenOnly):
    password: str = Field(min_length=12, max_length=128)

class ProfileEdit(BaseModel, extra="forbid"):
    display_name: str = Field(max_length=40)
    avatar_id: str | None = Field(max_length=12)


class ConfirmPassword(BaseModel, extra="forbid"):
    current_password: str = Field(min_length=1, max_length=128)


class EmailChange(ConfirmPassword):
    email: EmailStr


class PasswordChange(ConfirmPassword):
    new_password: str = Field(min_length=12, max_length=128)


class AccountDeletion(ConfirmPassword):
    confirm: StrictBool


class AddGame(BaseModel):
    game: Literal["memory", "treasures"]

GENERIC = {"message": "If eligible, check your email."}
INVALID_LINK = "This link is invalid or expired."
INVALID_LOGIN = "Invalid sign-in or email not verified."
LOG = logging.getLogger("mystic.accounts")


def make_engine(database_url, *, testing=False):
    if not testing and not database_url.startswith("postgresql"):
        raise RuntimeError("Use a separate PostgreSQL database for deployment.")
    engine = create_engine(database_url, hide_parameters=True, pool_pre_ping=True)
    if engine.dialect.name == "sqlite":
        @event.listens_for(engine, "connect")
        def sqlite_constraints(connection, _):
            connection.execute("PRAGMA foreign_keys=ON")
    return engine


def cleanup(session, timestamp):
    session.execute(delete(Ticket).where(Ticket.expires <= timestamp))
    session.execute(delete(RateLimit).where(RateLimit.expires <= timestamp))


def create_app(database_url, origin, send_mail, *, testing=False, checkout_provider=None, verified_timing=False, timing_clock=None, legal_address=None, production=False):
    legal_address = business_address(legal_address)
    if bool(getattr(checkout_provider, "live", False)) != production:
        raise ValueError("Checkout mode must match the Games environment.")
    if production and (testing or not legal_address):
        raise ValueError("Production requires approved legal identity and a non-test site.")
    terms_version = LIVE_TERMS_VERSION if production else TERMS_VERSION
    privacy_version = LIVE_PRIVACY_VERSION if production else PRIVACY_VERSION
    timing_clock = timing_clock or (lambda: time.time_ns() // 1_000_000)
    from commerce import GAME_BUNDLES, GAME_UPGRADE, archive_closed_orders, install, owned

    parsed = urlsplit(origin)
    local_http = testing and parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1", "::1")
    if (not parsed.hostname or parsed.path not in ("", "/") or parsed.query or parsed.fragment or
            parsed.username is not None or any(c.isspace() for c in origin) or not (parsed.scheme == "https" or local_http)):
        raise RuntimeError("An exact HTTPS origin is required outside loopback tests.")
    origin = origin.rstrip("/")
    cookie_name = "mystic_session" if local_http else COOKIE
    engine = make_engine(database_url, testing=testing)
    sessions = sessionmaker(bind=engine, expire_on_commit=False)
    if testing:
        Base.metadata.create_all(engine)
    insert = sqlite_insert if engine.dialect.name == "sqlite" else pg_insert
    app = FastAPI(title="Mystic Games account staging", docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(CORSMiddleware, allow_origins=[origin], allow_credentials=True,
                       allow_methods=["GET", "POST"], allow_headers=["Content-Type"])

    @app.middleware("http")
    async def protect(request: Request, call_next):
        source = request.headers.get("origin")
        if request.url.path.removesuffix("/") not in ("/commerce/webhook", "/games-api/commerce/webhook") and (
                (source is not None and source != origin) or
                (request.method not in ("GET", "HEAD", "OPTIONS") and source != origin)):
            return Response(status_code=403, headers={"Cache-Control": "no-store"})
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    @app.exception_handler(RequestValidationError)
    async def invalid_input(request, error):
        return JSONResponse({"detail": "Check the submitted fields."}, status_code=422)

    @app.exception_handler(SQLAlchemyError)
    async def unavailable(request, error):
        LOG.warning("Account storage unavailable")
        return JSONResponse({"detail": "Accounts are temporarily unavailable."}, status_code=503)

    def db():
        with sessions() as session:
            yield session

    def begin_write(session):
        # SQLite is an isolated test backend. PostgreSQL uses per-player row locks.
        if engine.dialect.name == "sqlite":
            session.connection().exec_driver_sql("BEGIN IMMEDIATE")

    def limit(request, action, email=""):
        peer = request.client.host if request.client else "unknown"
        timestamp = now()
        window = timestamp.replace(minute=0, second=0, microsecond=0)
        rules = [("all", 480), (peer, 30 if action == "login" else 10)]
        if action == "timed-write":
            rules = [("all", 60000), (peer, 12000), ("player|" + email, 2400)]
        elif action.startswith("save-") or action == "commerce-read":
            rules = [("all", 12000), (peer, 2400), ("player|" + email, 480)]
        elif action == "profile-edit":
            rules = [("all", 4800), (peer, 240), ("player|" + email, 60)]
        elif action.startswith("commerce-"):
            rules = [("all", 480), (peer, 90), ("player|" + email, 24)]
        elif email:
            rules.append((peer + "|" + email, 12 if action == "login" else 4))
            if action == "register" or action.startswith("mail-"):
                rules.append(("mailbox|" + email, 6))
        with sessions.begin() as session:
            begin_write(session)
            for identity, cap in rules:
                key = digest(f"{action}|{window.isoformat()}|{identity}")
                stmt = insert(RateLimit).values(key=key, count=1, expires=window+timedelta(hours=1))
                stmt = stmt.on_conflict_do_update(index_elements=["key"], set_={"count": RateLimit.count+1},
                                                   where=RateLimit.count < cap).returning(RateLimit.count)
                if session.scalar(stmt) is None:
                    # Commit preceding increments to bound work even for rejected requests.
                    allowed = False
                    break
            else:
                allowed = True
            if allowed:
                session.execute(delete(RateLimit).where(RateLimit.expires <= timestamp))
        if not allowed:
            raise HTTPException(429, "Too many attempts. Try again later.",
                                headers={"Retry-After": str(max(1, int((window+timedelta(hours=1)-timestamp).total_seconds())))})

    def lock_account(session, **where):
        return session.scalar(select(Player).filter_by(**where).with_for_update())

    def session_ticket(request, session, *, lock=False):
        raw = request.cookies.get(cookie_name, "")
        if not raw or len(raw) > 128:
            raise HTTPException(401, "Please sign in.")
        key = digest(raw)
        ticket = session.get(Ticket, key)
        if not ticket or ticket.purpose != "session" or ticket.expires <= now():
            raise HTTPException(401, "Please sign in.")
        account = lock_account(session, id=ticket.player_id) if lock else session.get(Player, ticket.player_id)
        if lock:
            ticket = session.get(Ticket, key, populate_existing=True)
        if not account or not account.verified_at or not ticket or ticket.expires <= now():
            raise HTTPException(401, "Please sign in.")
        request.state.session_expires = ticket.expires.replace(tzinfo=timezone.utc).isoformat()
        return account

    def player(request: Request, session: Session = Depends(db)):
        return session_ticket(request, session)

    def issue(session, account, purpose, duration):
        raw = secrets.token_urlsafe(32)
        session.add(Ticket(token_hash=digest(raw), player_id=account.id, purpose=purpose, expires=now()+duration))
        return raw

    def mail(email, purpose, token, game=None, intent=None):
        link = origin + ("/platform-preview/profile.html" if purpose == "email-change" else "/platform-preview/account.html")
        if intent in ("buy-memory", "buy-treasures", "buy-both"):
            link += "?intent=" + intent
        elif game in GAMES:
            link += "?game=" + game
            if intent == "upgrade":
                link += "&intent=upgrade"
        try:
            send_mail(email, purpose, link + "#" + purpose + "=" + token)
        except Exception:
            # Providers may include addresses or URLs in their exceptions.
            LOG.warning("Account mail delivery failed")

    def replace_link(session, account, purpose):
        session.execute(delete(Ticket).where(Ticket.player_id == account.id, Ticket.purpose == purpose))
        return issue(session, account, purpose, timedelta(hours=24) if purpose == "verify" else timedelta(minutes=30))

    def consume(session, raw, purpose):
        key = digest(raw)
        candidate = session.scalar(select(Ticket.player_id).where(Ticket.token_hash == key, Ticket.purpose == purpose))
        account = lock_account(session, id=candidate) if candidate else None
        if not account or session.scalar(delete(Ticket).where(
                Ticket.token_hash == key, Ticket.purpose == purpose, Ticket.expires > now()
        ).returning(Ticket.player_id)) is None:
            raise HTTPException(400, INVALID_LINK)
        return account

    @app.get("/health")
    def health():
        return {"status": "ok", "accounts": "production" if production else "staging", "registration": bool(legal_address),
                "termsVersion": terms_version, "avatarIds": AVATARS,
                "shopPrices": {"single": GAME_UPGRADE, "both": GAME_BUNDLES[2]}}

    @app.post("/register", status_code=202)
    def register(data: Credentials, request: Request, tasks: BackgroundTasks, session: Session = Depends(db)):
        if not legal_address:
            raise HTTPException(503, "Registration is unavailable while legal information is incomplete.")
        if data.terms_accepted is not True:
            raise HTTPException(422, "Accept the Terms & Conditions to register.")
        if data.terms_version != terms_version:
            raise HTTPException(409, "The terms have changed. Reload and read the current terms.")
        name = validated_display_name(data.display_name)
        email = str(data.email).casefold()
        limit(request, "register", email)
        password = PH.hash(data.password)
        begin_write(session)
        account = Player(id=secrets.token_hex(24), email=email, password=password)
        result = session.scalar(insert(Player).values(id=account.id, email=email, password=password)
                                .on_conflict_do_nothing(index_elements=["email"]).returning(Player.id))
        if result:
            if name or data.avatar_id is not None:
                session.add(PlayerProfile(player_id=account.id, display_name=name, avatar_id=data.avatar_id))
            session.add(TermsAcceptance(player_id=account.id, terms_version=terms_version,
                                        privacy_version=privacy_version, accepted_at=now()))
            raw = issue(session, account, "verify", timedelta(hours=24))
        session.commit()
        if result:
            tasks.add_task(mail, email, "verify", raw, data.game, data.intent)
        return {"message": "Please check your email for a verification link. If you already have an account, you can sign in."}

    def request_link(data, request, tasks, session, purpose):
        email = str(data.email).casefold()
        limit(request, "mail-" + purpose, email)
        begin_write(session)
        account = lock_account(session, email=email)
        raw = None
        if account and bool(account.verified_at) == (purpose == "reset"):
            raw = replace_link(session, account, purpose)
        session.commit()
        if raw:
            tasks.add_task(mail, email, purpose, raw, data.game, data.intent)
        return GENERIC

    @app.post("/resend-verification", status_code=202)
    def resend(data: EmailOnly, request: Request, tasks: BackgroundTasks, session: Session = Depends(db)):
        return request_link(data, request, tasks, session, "verify")

    @app.post("/request-reset", status_code=202)
    def request_reset(data: EmailOnly, request: Request, tasks: BackgroundTasks, session: Session = Depends(db)):
        return request_link(data, request, tasks, session, "reset")

    @app.post("/verify")
    def verify(data: TokenOnly, request: Request, session: Session = Depends(db)):
        limit(request, "verify")
        begin_write(session)
        account = consume(session, data.token, "verify")
        account.verified_at = account.verified_at or now()
        session.commit()
        return {"message": "Your email address has been verified. You can now sign in."}

    @app.post("/login")
    def login(data: Login, response: Response, request: Request, session: Session = Depends(db)):
        email = str(data.email).casefold()
        limit(request, "login", email)
        begin_write(session)
        account = lock_account(session, email=email)
        try:
            valid = PH.verify(account.password if account else DUMMY, data.password)
        except (VerificationError, InvalidHashError):
            valid = False
        if not valid or not account or not account.verified_at:
            raise HTTPException(401, INVALID_LOGIN)
        old = request.cookies.get(cookie_name)
        if old and len(old) <= 128:
            session.execute(delete(Ticket).where(Ticket.token_hash == digest(old), Ticket.purpose == "session"))
        raw = issue(session, account, "session", timedelta(days=14))
        session.commit()
        response.set_cookie(cookie_name, raw, max_age=14*86400, secure=not local_http,
                            httponly=True, samesite="lax", path="/")
        return {"message": "Signed in."}

    @app.post("/logout")
    def logout(request: Request, response: Response, session: Session = Depends(db)):
        raw = request.cookies.get(cookie_name, "")
        if raw and len(raw) <= 128:
            begin_write(session)
            session.execute(delete(Ticket).where(Ticket.token_hash == digest(raw), Ticket.purpose == "session"))
            session.commit()
        response.delete_cookie(cookie_name, path="/", secure=not local_http, httponly=True, samesite="lax")
        return {"message": "Signed out."}

    @app.post("/reset")
    def reset(data: Reset, request: Request, session: Session = Depends(db)):
        limit(request, "reset")
        password = PH.hash(data.password)
        begin_write(session)
        account = consume(session, data.token, "reset")
        account.password = password
        session.execute(delete(Ticket).where(Ticket.player_id == account.id, Ticket.purpose.in_(["session", "reset", "email-change"])))
        session.commit()
        return {"message": "Password changed. Please sign in again."}

    def profile_view(account, session):
        profile = session.get(PlayerProfile, account.id)
        return {"playerId": account.id, "displayName": profile.display_name if profile else "",
                "avatarId": profile.avatar_id if profile else None, "avatarIds": AVATARS,
                "email": account.email}

    def profile_writer(request, session, action, password=None):
        account = session_ticket(request, session)
        limit(request, action, account.id)
        session.rollback()
        begin_write(session)
        account = session_ticket(request, session, lock=True)
        if password is not None:
            try:
                valid = PH.verify(account.password, password)
            except (VerificationError, InvalidHashError):
                valid = False
            if not valid:
                raise HTTPException(403, "The current password was not accepted.")
        return account

    def revoke_account_links(session, account):
        session.execute(delete(Ticket).where(Ticket.player_id == account.id))

    def clear_session(response):
        response.delete_cookie(cookie_name, path="/", secure=not local_http, httponly=True, samesite="lax")

    @app.get("/profile")
    def profile(request: Request, session: Session = Depends(db)):
        return profile_view(session_ticket(request, session), session)

    @app.post("/profile")
    def update_profile(data: ProfileEdit, request: Request, session: Session = Depends(db)):
        name = validated_display_name(data.display_name)
        if data.avatar_id is not None and data.avatar_id not in AVATARS:
            raise HTTPException(422, "Choose an available avatar.")
        account = profile_writer(request, session, "profile-edit")
        session.merge(PlayerProfile(player_id=account.id, display_name=name, avatar_id=data.avatar_id))
        session.commit()
        return profile_view(account, session)

    @app.post("/profile/email", status_code=202)
    def change_email(data: EmailChange, request: Request, tasks: BackgroundTasks, session: Session = Depends(db)):
        account = profile_writer(request, session, "mail-email-change", data.current_password)
        email = str(data.email).casefold()
        if email == account.email:
            raise HTTPException(422, "Enter a different email address.")
        if session.scalar(select(Player.id).where(Player.email == email)):
            raise HTTPException(409, "That email address cannot be used.")
        session.execute(delete(Ticket).where(Ticket.player_id == account.id, Ticket.purpose == "email-change"))
        raw = issue(session, account, "email-change", timedelta(minutes=30))
        session.flush()
        session.add(PendingEmail(token_hash=digest(raw), email=email))
        session.commit()
        tasks.add_task(mail, email, "email-change", raw)
        return {"message": "Check the new email for a verification link. Your current email stays active until verification."}

    @app.post("/profile/email/verify")
    def verify_email_change(data: TokenOnly, response: Response, request: Request, session: Session = Depends(db)):
        limit(request, "verify-email-change")
        begin_write(session)
        pending = session.get(PendingEmail, digest(data.token))
        if not pending:
            raise HTTPException(400, INVALID_LINK)
        email = pending.email
        account = consume(session, data.token, "email-change")
        account.email = email
        account.verified_at = now()
        try:
            revoke_account_links(session, account)
            session.commit()
        except IntegrityError:
            session.rollback()
            raise HTTPException(409, "That email address cannot be used.") from None
        clear_session(response)
        return {"message": "Email changed. Sign in with your new email address."}

    @app.post("/profile/password")
    def change_password(data: PasswordChange, response: Response, request: Request, session: Session = Depends(db)):
        account = profile_writer(request, session, "profile-password", data.current_password)
        account.password = PH.hash(data.new_password)
        revoke_account_links(session, account)
        session.commit()
        clear_session(response)
        return {"message": "Password changed. Please sign in again."}

    @app.post("/profile/delete")
    def delete_account(data: AccountDeletion, response: Response, request: Request, session: Session = Depends(db)):
        if not data.confirm:
            raise HTTPException(422, "Confirm permanent account deletion.")
        account = profile_writer(request, session, "profile-delete", data.current_password)
        archive_closed_orders(session, account.id, production=production)
        session.delete(account)
        session.commit()
        clear_session(response)
        return {"message": "Account deleted.", "playerId": account.id}

    @app.get("/me")
    def me(account: Player = Depends(player)):
        return {"email": account.email}

    @app.get("/library")
    def library(account: Player = Depends(player), session: Session = Depends(db)):
        games = session.scalars(select(Library.game).where(Library.player_id == account.id)).all()
        return {"games": [{"game": game, "access": "free"} for game in sorted(games)]}

    @app.post("/library")
    def add_game(data: AddGame, request: Request, session: Session = Depends(db)):
        begin_write(session)
        account = session_ticket(request, session, lock=True)
        session.execute(insert(Library).values(id=secrets.token_hex(24), player_id=account.id, game=data.game)
                        .on_conflict_do_nothing(index_elements=["player_id", "game"]))
        session.commit()
        return {"game": data.game, "access": "free"}

    def require_game(session, account, game):
        if game not in GAMES or session.scalar(select(Library.id).where(
                Library.player_id == account.id, Library.game == game)) is None:
            raise HTTPException(403, "Add this free game in My Games first.")

    def save_view(request, account, row):
        return {"player": account.id, "sessionExpires": request.state.session_expires, "revision": row.revision if row else 0,
                "mutation": row.mutation if row else None, "data": row.data if row else
                {"version": 1, "completedThrough": 0, "rounds": []}}

    @app.get("/saves/{game}")
    def read_save(game: str, request: Request, session: Session = Depends(db)):
        account = session_ticket(request, session)
        require_game(session, account, game)
        limit(request, "save-read", account.id)
        return save_view(request, account, session.get(CloudSave, (account.id, game)))

    def authorize_save(game: str, request: Request, session: Session = Depends(db)):
        account = session_ticket(request, session)
        require_game(session, account, game)
        limit(request, "timed-write" if verified_timing and game == "memory" and "/economy/" in request.url.path
              else "save-write", account.id)
        return account.id

    async def read_bounded(request, model):
        raw = bytearray()
        async for chunk in request.stream():
            if len(raw) + len(chunk) > MAX_SAVE_BYTES:
                raise HTTPException(413, "This save is too large.")
            raw.extend(chunk)
        try:
            return model.model_validate_json(raw)
        except ValidationError:
            raise HTTPException(422, "This save format is invalid.") from None

    async def save_body(request: Request):
        return await read_bounded(request, SaveWrite)

    @app.post("/saves/{game}")
    def write_save(game: str, request: Request, authorized: str = Depends(authorize_save),
                   payload: SaveWrite = Depends(save_body), session: Session = Depends(db)):
        if authorized != payload.player:
            raise HTTPException(403, "Your sign-in has changed.")
        # Recheck the cookie after throttling and hold the player lock through commit.
        session.rollback()
        begin_write(session)
        account = session_ticket(request, session, lock=True)
        require_game(session, account, game)
        if any(isinstance(round, Memory) != (game == "memory") for round in payload.data.rounds):
            raise HTTPException(422, "This round belongs to a different game.")
        data = payload.data.model_dump(mode="json")
        row = session.get(CloudSave, (account.id, game))
        current = save_view(request, account, row)
        if row and row.mutation == payload.mutation and row.revision == payload.revision + 1 and row.data == data:
            return current
        if current["revision"] != payload.revision or data["completedThrough"] < current["data"]["completedThrough"]:
            raise HTTPException(409, "A newer save is available.")
        if row is None:
            row = CloudSave(player_id=account.id, game=game)
            session.add(row)
        row.revision = payload.revision + 1
        row.mutation = payload.mutation
        row.data = data
        session.commit()
        return save_view(request, account, row)

    def world_limits(session, player_id, game):
        ownership = owned(session, player_id, production=production)
        upgraded = (game, "life") in ownership
        return [500 if upgraded else 100] + [
            500 if (game, world) in ownership and (production or upgraded) else 0 for world in economy.WORLDS[1:]
        ]

    def world_cap(world, limits):
        if world not in economy.WORLDS or not (cap := limits[economy.WORLDS.index(world)]):
            raise HTTPException(403, "This sanctuary is locked.")
        return cap

    def economy_view(request, account, session, game, world, life, row, limits):
        state = row.state if row else economy.blank()
        wallet = life.state if life else economy.blank()
        gallery = {key: (cards, order, earned) for key, cards, order, earned in session.execute(
            select(EconomySave.sanctuary, EconomySave.state["cards"], EconomySave.state["cardOrder"],
                   EconomySave.state["earnedCrystals"]).where(EconomySave.player_id == account.id,
                                                             EconomySave.game == game))}
        at = timing_clock()
        return {"player":account.id, "sessionExpires":request.state.session_expires, "world":world,
                "timedAvailable":verified_timing and game == "memory",
                "limits":limits, "revision":life.revision if life else 0, "mutation":life.mutation if life else None,
                "data":{"version":1, "completedThrough":state["completed"], "rounds":[economy.visible_round(round_, at) for round_ in state["rounds"].values()]},
                "collections":[gallery.get(key, (None, None, None))[0] or [] for key in economy.WORLDS],
                "cardOrders":[gallery.get(key, (None, None, None))[1] or economy.CARD_ORDERS[key][game]
                              for key in economy.WORLDS],
                "crystalCollections":[gallery.get(key, (None, None, None))[2] or 0 for key in economy.WORLDS],
                "ledger":{"coins":wallet["coins"], "crystals":wallet["crystals"],
                          **{key:state[key] for key in ("cards", "purchases", "receipt")}}}

    @app.get("/economy/{game}")
    def read_economy(game: str, request: Request, world: str = "life", session: Session = Depends(db)):
        account = session_ticket(request, session)
        require_game(session, account, game)
        limit(request, "save-read", account.id)
        # Read under the player lock so wallet, progress, revision and gallery agree,
        # including on PostgreSQL's default READ COMMITTED isolation level.
        session.rollback()
        begin_write(session)
        account = session_ticket(request, session, lock=True)
        require_game(session, account, game)
        limits = world_limits(session, account.id, game)
        world_cap(world, limits)
        life = session.get(EconomySave, (account.id, game, "life"))
        row = life if world == "life" else session.get(EconomySave, (account.id, game, world))
        return economy_view(request, account, session, game, world, life, row, limits)

    async def economy_body(request: Request):
        payload = await read_bounded(request, economy.EconomyWrite)
        request.state.timing_received = timing_clock()
        return payload

    @app.post("/economy/{game}")
    def write_economy(game: str, request: Request, world: str = "life", authorized: str = Depends(authorize_save),
                      payload: economy.EconomyWrite = Depends(economy_body), session: Session = Depends(db)):
        if authorized != payload.player:
            raise HTTPException(403, "Your sign-in has changed.")
        session.rollback()
        begin_write(session)
        account = session_ticket(request, session, lock=True)
        require_game(session, account, game)
        limits = world_limits(session, account.id, game)
        cap = world_cap(world, limits)
        life = session.get(EconomySave, (account.id, game, "life"))
        row = life if world == "life" else session.get(EconomySave, (account.id, game, world))
        # Keep the original Life request fingerprint so in-flight v1 retries survive rollout.
        fingerprint = digest(("" if world == "life" else world + "|") + payload.model_dump_json())
        if life and life.mutation == payload.mutation and life.request_hash == fingerprint:
            return economy_view(request, account, session, game, world, life, row, limits)
        revision = life.revision if life else 0
        if payload.revision != revision or life and life.mutation == payload.mutation:
            raise HTTPException(409, "A newer save is available.")
        state = deepcopy(row.state) if row else economy.blank()
        wallet = deepcopy(life.state) if life else economy.blank()
        wallet.setdefault("cardOrder", economy.CARD_ORDERS["life"][game])
        old_coins, old_crystals = wallet["coins"], wallet["crystals"]
        state.update(coins=old_coins, crystals=old_crystals)
        state.setdefault("cardOrder", economy.CARD_ORDERS[world][game])
        economy.apply(game, state, payload, cap, timed_enabled=verified_timing,
                      received=request.state.timing_received, now=timing_clock())
        # Version only newly issued Tree of Life artwork. Older rounds keep their original art.
        if world == "life" and isinstance(payload.command, economy.Start):
            for issued in state["rounds"].values():
                if issued["level"] == payload.command.level:
                    issued["spriteVersion"] = 1
        if len(json.dumps(state, separators=(",", ":")).encode()) > MAX_SAVE_BYTES:
            raise HTTPException(413, "Finish or replace an existing round to make room in your save.")
        if life is None:
            life = EconomySave(player_id=account.id, game=game, sanctuary="life")
            session.add(life)
        life.revision = revision + 1
        life.mutation = payload.mutation
        life.request_hash = fingerprint
        coins, crystals = state["coins"], state["crystals"]
        if world == "life":
            life.state = state
            row = life
        else:
            if row is None:
                row = EconomySave(player_id=account.id, game=game, sanctuary=world)
                session.add(row)
            row.revision, row.mutation, row.request_hash = life.revision, life.mutation, fingerprint
            row.state = {**state, "coins":0, "crystals":0}
            life.state = {**wallet, "coins":coins, "crystals":crystals}
        receipt = state["receipt"]
        command = payload.command
        if (receipt and (receipt["coins"] or receipt["earned"])) or isinstance(command, (economy.Peek, economy.Exchange)):
            session.add(EconomyEvent(player_id=account.id, game=game, sanctuary=world, revision=life.revision,
                                     operation=command.type if command else "completion",
                                     coins=coins - old_coins, crystals=crystals - old_crystals,
                                     detail={key:value for key,value in receipt.items() if key != "round"} if receipt else command.model_dump()))
        session.flush()
        result = economy_view(request, account, session, game, world, life, row, limits)
        session.commit()
        return result

    install(app, provider=checkout_provider, origin=origin, get_db=db, session_ticket=session_ticket,
            begin_write=begin_write, limit=limit, insert=insert, legal_address=legal_address, send_mail=send_mail)
    return app
