"""Isolated staging account API. No Lumea database or payment integration."""
import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Literal
from urllib.parse import urlsplit

import httpx
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError, InvalidHashError
from fastapi import FastAPI, Request, Response, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import create_engine, String, DateTime, ForeignKey, UniqueConstraint, select, delete
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker, Session

COOKIE = "mystic_session"
PH = PasswordHasher()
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

class Ticket(Base):
    __tablename__ = "mystic_tickets"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    player_id: Mapped[str] = mapped_column(ForeignKey("mystic_players.id", ondelete="CASCADE"), index=True)
    purpose: Mapped[str] = mapped_column(String(20))
    expires: Mapped[datetime] = mapped_column(DateTime)

class Library(Base):
    __tablename__ = "mystic_library"
    __table_args__ = (UniqueConstraint("player_id", "game"),)
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    player_id: Mapped[str] = mapped_column(ForeignKey("mystic_players.id", ondelete="CASCADE"), index=True)
    game: Mapped[str] = mapped_column(String(20))

class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)

class Login(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

class EmailOnly(BaseModel):
    email: EmailStr

class TokenOnly(BaseModel):
    token: str = Field(min_length=32, max_length=128)

class Reset(TokenOnly):
    password: str = Field(min_length=12, max_length=128)

class AddGame(BaseModel):
    game: Literal["memory", "treasures"]

def create_app(database_url, origin, send_mail, *, testing=False):
    parsed = urlsplit(origin)
    if not parsed.hostname or parsed.path not in ("", "/") or parsed.query or parsed.fragment or parsed.username or (parsed.scheme != "https" and not testing):
        raise RuntimeError("An exact HTTPS public origin is required.")
    origin = origin.rstrip("/")
    if not testing and not database_url.startswith("postgresql"):
        raise RuntimeError("Use a separate PostgreSQL database for deployment.")
    engine = create_engine(database_url, connect_args={"check_same_thread": False} if database_url.startswith("sqlite") else {})
    sessions = sessionmaker(bind=engine, expire_on_commit=False)
    if testing:
        Base.metadata.create_all(engine)
    app = FastAPI(title="Mystic Games account staging", docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(CORSMiddleware, allow_origins=[origin], allow_credentials=True, allow_methods=["GET", "POST"], allow_headers=["Content-Type"])

    @app.middleware("http")
    async def protect(request: Request, call_next):
        if request.method not in ("GET", "HEAD", "OPTIONS") and request.headers.get("origin") != origin:
            return Response(status_code=403)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    def db():
        with sessions() as session:
            yield session

    def player(request: Request, session: Session = Depends(db)):
        raw = request.cookies.get(COOKIE, "")
        if not raw or len(raw) > 128:
            raise HTTPException(401, "Please sign in.")
        ticket = session.get(Ticket, digest(raw))
        if not ticket or ticket.purpose != "session" or ticket.expires <= now():
            raise HTTPException(401, "Please sign in.")
        account = session.get(Player, ticket.player_id)
        if not account or not account.verified_at:
            raise HTTPException(401, "Please sign in.")
        return account

    def issue(session, account, purpose, duration):
        raw = secrets.token_urlsafe(32)
        session.add(Ticket(token_hash=digest(raw), player_id=account.id, purpose=purpose, expires=now()+duration))
        return raw

    def send_link(email, purpose, token):
        # The frontend will consume fragment tokens and POST them, not leak them in URLs or GET requests.
        send_mail(email, purpose, origin + "/account.html#" + purpose + "=" + token)

    def consume(session, raw, purpose):
        ticket = session.scalar(select(Ticket).where(Ticket.token_hash == digest(raw)).with_for_update())
        if not ticket or ticket.purpose != purpose or ticket.expires <= now():
            raise HTTPException(400, "This link is invalid or expired.")
        account = session.scalar(select(Player).where(Player.id == ticket.player_id).with_for_update())
        if not account:
            raise HTTPException(400, "This link is invalid or expired.")
        session.delete(ticket)
        return account

    @app.get("/health")
    def health():
        return {"status": "ok"}

    @app.post("/register", status_code=202)
    def register(data: Credentials, session: Session = Depends(db)):
        email = str(data.email).casefold()
        password = PH.hash(data.password)
        existing = session.scalar(select(Player).where(Player.email == email))
        if not existing:
            account = Player(id=secrets.token_hex(24), email=email, password=password)
            session.add(account)
            try:
                session.flush()
                raw = issue(session, account, "verify", timedelta(hours=24))
                session.commit()
            except IntegrityError:
                session.rollback()
                return {"message": "If eligible, check your email."}
            send_link(email, "verify", raw)
        return {"message": "If eligible, check your email."}

    @app.post("/verify")
    def verify(data: TokenOnly, session: Session = Depends(db)):
        account = consume(session, data.token, "verify")
        account.verified_at = account.verified_at or now()
        session.commit()
        return {"message": "Email verified. You can sign in."}

    @app.post("/login")
    def login(data: Login, response: Response, request: Request, session: Session = Depends(db)):
        account = session.scalar(select(Player).where(Player.email == str(data.email).casefold()))
        try:
            valid = PH.verify(account.password if account else DUMMY, data.password)
        except (VerificationError, InvalidHashError):
            valid = False
        if not valid or not account or not account.verified_at:
            raise HTTPException(401, "Invalid sign-in or email not verified.")
        old = request.cookies.get(COOKIE)
        if old and len(old) <= 128:
            session.execute(delete(Ticket).where(Ticket.token_hash == digest(old), Ticket.purpose == "session"))
        raw = issue(session, account, "session", timedelta(days=14))
        session.commit()
        response.set_cookie(COOKIE, raw, max_age=14*86400, secure=True, httponly=True, samesite="lax", path="/")
        return {"message": "Signed in."}

    @app.post("/logout")
    def logout(request: Request, response: Response, session: Session = Depends(db)):
        raw = request.cookies.get(COOKIE, "")
        if raw and len(raw) <= 128:
            session.execute(delete(Ticket).where(Ticket.token_hash == digest(raw), Ticket.purpose == "session"))
            session.commit()
        response.delete_cookie(COOKIE, path="/", secure=True, httponly=True, samesite="lax")
        return {"message": "Signed out."}

    @app.post("/request-reset", status_code=202)
    def request_reset(data: EmailOnly, session: Session = Depends(db)):
        account = session.scalar(select(Player).where(Player.email == str(data.email).casefold()))
        if account and account.verified_at:
            raw = issue(session, account, "reset", timedelta(minutes=30))
            session.commit()
            send_link(account.email, "reset", raw)
        return {"message": "If eligible, check your email."}

    @app.post("/reset")
    def reset(data: Reset, session: Session = Depends(db)):
        account = consume(session, data.token, "reset")
        account.password = PH.hash(data.password)
        session.flush()
        session.execute(delete(Ticket).where(Ticket.player_id == account.id, Ticket.purpose.in_(["session", "reset"])))
        session.commit()
        return {"message": "Password changed. Please sign in again."}

    @app.get("/me")
    def me(account: Player = Depends(player)):
        return {"email": account.email}

    @app.get("/library")
    def library(account: Player = Depends(player), session: Session = Depends(db)):
        games = session.scalars(select(Library.game).where(Library.player_id == account.id)).all()
        return {"games": [{"game": game, "access": "free"} for game in sorted(games)]}

    @app.post("/library")
    def add_game(data: AddGame, account: Player = Depends(player), session: Session = Depends(db)):
        session.add(Library(id=secrets.token_hex(24), player_id=account.id, game=data.game))
        try:
            session.commit()
        except IntegrityError:
            session.rollback()
        return {"game": data.game, "access": "free"}

    return app

def configured_app():
    # A missing secret/configuration fails closed; never reuse Lumea's DATABASE_URL.
    key = os.environ["MYSTIC_RESEND_API_KEY"]
    sender = os.environ["MYSTIC_FROM_EMAIL"]
    def send_mail(email, purpose, link):
        subject = "Verify your Mystic Games email" if purpose == "verify" else "Reset your Mystic Games password"
        with httpx.Client(timeout=10) as client:
            response = client.post("https://api.resend.com/emails", headers={"Authorization": "Bearer " + key},
                json={"from": sender, "to": [email], "subject": subject, "text": subject + ":\n" + link + "\nIf you did not request this, ignore this email."})
            response.raise_for_status()
    return create_app(os.environ["MYSTIC_DATABASE_URL"], os.environ["MYSTIC_PUBLIC_ORIGIN"], send_mail)

# Use uvicorn app:configured_app --factory. No implicit database initialization in production.
