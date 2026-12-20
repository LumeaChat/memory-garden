"""Permanent Games ownership and an immutable versioned checkout catalogue."""
import hashlib
import json
import secrets
from datetime import datetime, timezone
from typing import Annotated, Literal

from fastapi import Depends, HTTPException, Request
from fastapi.responses import PlainTextResponse
from pydantic import Field, StrictBool
from sqlalchemy import ForeignKey, Integer, JSON, String, delete, or_, select
from sqlalchemy.orm import Mapped, mapped_column
from starlette.concurrency import run_in_threadpool

from app import Base, EconomySave, Library, Player
from legal import SUPPORT, TRADER, checkout_terms
from save_schema import StrictModel
from stripe import SignatureVerificationError
from stripe_checkout import (EVENTS, charged_total, checkout_url, games_reference, managed_session,
                             payment_record, session_reference)

Game = Literal["memory", "treasures"]
World = Literal["moon", "tropical", "forest"]
GAMES = {"memory": "Memory Gardens", "treasures": "Mystic Treasures"}
WORLDS = {"moon": "Moonlight", "tropical": "Tropical Paradise", "forest": "Enchanted Forest"}
# Previous direct (1) and managed (2) orders retain their metadata and stored amounts.
DIRECT_CATALOGUE = 3
MANAGED_CATALOGUE = 4
MANAGED_CATALOGUES = (2, MANAGED_CATALOGUE)
GAME_UPGRADE = 299
GAME_BUNDLES = {2: 499, 3: 499, 4: 599, 5: 799, 6: 899}
WORLD_BUNDLES = {2: 149, 3: 199, 4: 249, 5: 299}
PENDING = ("creating", "open", "processing")
REVIEW_EVENTS = {kind for kind in EVENTS if kind.startswith(("charge.", "refund."))}
PAY_EVENTS = ("checkout.session.completed", "checkout.session.async_payment_succeeded")


class Order(Base):
    __tablename__ = "mystic_orders"
    id: Mapped[str] = mapped_column(String(48), primary_key=True)
    player_id: Mapped[str] = mapped_column(ForeignKey("mystic_players.id", ondelete="CASCADE"), index=True)
    selection: Mapped[dict] = mapped_column(JSON)
    items: Mapped[list] = mapped_column(JSON)
    amount: Mapped[int] = mapped_column(Integer)
    label: Mapped[str] = mapped_column(String(140))
    catalogue: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20))
    expires_at: Mapped[int] = mapped_column(Integer)
    session_id: Mapped[str | None] = mapped_column(String(255), unique=True)
    intent: Mapped[str | None] = mapped_column(String(255), unique=True)

    def metadata_fields(self):
        items = json.dumps(self.items, separators=(",", ":"), sort_keys=True)
        return {"order": self.id, "player": self.player_id, "quote": hashlib.sha256(items.encode()).hexdigest(),
                "catalogue": str(self.catalogue),
                **({"platform": "mystic_games"} if self.catalogue in MANAGED_CATALOGUES else {})}


class SupplyConsent(Base):
    __tablename__ = "mystic_supply_consents"
    order_id: Mapped[str] = mapped_column(ForeignKey("mystic_orders.id", ondelete="CASCADE"), primary_key=True)
    terms: Mapped[dict] = mapped_column(JSON)
    address: Mapped[str] = mapped_column(String(1000))
    accepted_at: Mapped[int] = mapped_column(Integer)
    confirmation: Mapped[str | None] = mapped_column(String)
    emailed_at: Mapped[int | None] = mapped_column(Integer)


class RetainedPurchase(Base):
    """Restricted financial record after an account is deleted."""
    __tablename__ = "mystic_retained_purchases"
    order_id: Mapped[str] = mapped_column(String(48), primary_key=True)
    checkout_id: Mapped[str | None] = mapped_column(String(255), unique=True)
    payment_id: Mapped[str | None] = mapped_column(String(255), unique=True)
    record: Mapped[dict] = mapped_column(JSON)


class Ownership(Base):
    __tablename__ = "mystic_ownership"
    player_id: Mapped[str] = mapped_column(ForeignKey("mystic_players.id", ondelete="CASCADE"), primary_key=True)
    game: Mapped[str] = mapped_column(String(20), primary_key=True)
    world: Mapped[str] = mapped_column(String(20), primary_key=True)
    source: Mapped[str] = mapped_column(String(20))
    order_id: Mapped[str | None] = mapped_column(ForeignKey("mystic_orders.id"))


class PaymentEvent(Base):
    __tablename__ = "mystic_payment_events"
    id: Mapped[str] = mapped_column(String(255), primary_key=True)
    kind: Mapped[str] = mapped_column(String(80))
    intent: Mapped[str | None] = mapped_column(String(255), index=True)
    order_id: Mapped[str | None] = mapped_column(ForeignKey("mystic_orders.id"))


class CrystalClaim(Base):
    __tablename__ = "mystic_crystal_claims"
    player_id: Mapped[str] = mapped_column(ForeignKey("mystic_players.id", ondelete="CASCADE"), primary_key=True)
    game: Mapped[str] = mapped_column(String(20), primary_key=True)
    world: Mapped[str] = mapped_column(String(20), primary_key=True)
    cost: Mapped[int] = mapped_column(Integer)


class RefundEvidence(Base):
    __tablename__ = "mystic_refund_evidence"
    event_id: Mapped[str] = mapped_column(String(255), primary_key=True)
    intent: Mapped[str] = mapped_column(String(255), index=True)
    kind: Mapped[str] = mapped_column(String(80))
    observed_at: Mapped[int] = mapped_column(Integer)
    details: Mapped[dict] = mapped_column(JSON)


class RefundDecision(Base):
    __tablename__ = "mystic_refund_decisions"
    id: Mapped[str] = mapped_column(String(48), primary_key=True)
    order_id: Mapped[str] = mapped_column(String(48), index=True)
    evidence_id: Mapped[str] = mapped_column(String(255))
    action: Mapped[str] = mapped_column(String(16))
    operator: Mapped[str] = mapped_column(String(120))
    case_ref: Mapped[str] = mapped_column(String(120))
    recorded_at: Mapped[int] = mapped_column(Integer)


TABLES = tuple(model.__table__ for model in (Order, Ownership, PaymentEvent, CrystalClaim))


class Games(StrictModel):
    type: Literal["games"]
    games: list[Game] = Field(min_length=1, max_length=2)


class Sanctuaries(StrictModel):
    type: Literal["sanctuaries"]
    game: Game
    worlds: list[World] = Field(min_length=1, max_length=3)


class SupplyDecision(StrictModel):
    version: str = Field(max_length=48)
    terms_version: str = Field(max_length=48)
    immediate_supply: StrictBool
    acknowledge_loss: StrictBool


class Checkout(StrictModel):
    consent: SupplyDecision | None = None
    selection: Annotated[Games | Sanctuaries, Field(discriminator="type")]


class Claim(StrictModel):
    game: Game
    world: World
    method: Literal["complimentary", "crystals"]


def epoch():
    return int(datetime.now(timezone.utc).timestamp())


def refund_decision(db, order_id):
    return db.scalar(select(RefundDecision).where(RefundDecision.order_id == order_id)
                     .order_by(RefundDecision.recorded_at.desc(), RefundDecision.id.desc()).limit(1))


def owned(db, player_id, *, production=False):
    rows = db.scalars(select(Ownership).where(Ownership.player_id == player_id)).all()
    if not production:
        return {(row.game, row.world): row.source for row in rows}
    decisions = db.scalars(select(RefundDecision).join(Order, Order.id == RefundDecision.order_id)
                           .where(Order.player_id == player_id)
                           .order_by(RefundDecision.recorded_at, RefundDecision.id))
    actions = {decision.order_id: decision.action for decision in decisions}
    return {(row.game, row.world): row.source for row in rows if actions.get(row.order_id) != "revoke"}



def quote(selection, ownership):
    if isinstance(selection, Games):
        items = sorted((game, "life") for game in selection.games)
        amount = GAME_UPGRADE if len(items) == 1 else GAME_BUNDLES[len(items)]
        label = GAMES[items[0][0]] + " upgrade" if len(items) == 1 else "Mystic Games bundle"
    else:
        game = selection.game
        if (game, "life") not in ownership or not any(
                ownership.get((game, world)) == "complimentary" for world in WORLDS):
            raise HTTPException(409, "Choose your complimentary sanctuary before buying others.")
        items = sorted((game, world) for world in selection.worlds)
        amount = 99 if len(items) == 1 else WORLD_BUNDLES[len(items)]
        label = WORLDS[items[0][1]] if len(items) == 1 else GAMES[game] + " sanctuary bundle"
    if len(set(items)) != len(items) or any(item in ownership for item in items):
        raise HTTPException(409, "Choose distinct products you do not own.")
    return [list(item) for item in items], amount, label


def pending(db, player_id):
    return db.scalar(select(Order).where(Order.player_id == player_id, Order.status.in_((*PENDING, "review"))))


def order_view(order):
    return {"id":order.id, "items":order.items, "amount":order.amount, "currency":"gbp",
            "status":order.status, "expiresAt":order.expires_at}


def session_matches(order, checkout, *, lines, live=False):
    if (checkout.get("livemode") is not live or checkout.get("mode") != "payment" or
            checkout.get("client_reference_id") != order.id or checkout.get("metadata") != order.metadata_fields() or
            checkout.get("currency") != "gbp" or checkout.get("amount_total") != order.amount or
            checkout.get("amount_subtotal") != order.amount or checkout.get("id") != order.session_id):
        return False
    managed = order.catalogue in MANAGED_CATALOGUES
    if managed:
        if not managed_session(order, checkout):
            return False
    elif live or order.catalogue not in (1, DIRECT_CATALOGUE) or (checkout.get("managed_payments") or {}).get("enabled"):
        return False
    if not lines:
        return True
    listed = checkout.get("line_items") or {}
    items = listed.get("data") or []
    if listed.get("has_more") is not False or len(items) != 1:
        return False
    line = items[0]
    price = line.get("price") or {}
    product = price.get("product") or {}
    return (type(line.get("quantity")) is int and line.get("quantity") == 1 and line.get("amount_total") == order.amount and
            price.get("currency") == "gbp" and price.get("unit_amount") == order.amount and
            isinstance(product, dict) and product.get("metadata") == order.metadata_fields()
            and (not managed or managed_session(order, checkout, line)))


def archive_closed_orders(db, player_id, *, production=False):
    orders = list(db.scalars(select(Order).where(Order.player_id == player_id)))
    if any(order.status in (*PENDING, "review") for order in orders):
        raise HTTPException(409, f"Resolve any open or disputed checkout before deleting your account. Contact {SUPPORT} if you need help.")
    for order in orders:
        if order.status == "fulfilled" and (not production or order.intent or order.session_id):
            consent = db.get(SupplyConsent, order.id)
            db.add(RetainedPurchase(order_id=order.id, checkout_id=order.session_id, payment_id=order.intent,
                                   record={"items": order.items, "amount": order.amount, "currency": "gbp",
                                           "paymentReview": sorted(set(db.scalars(select(PaymentEvent.kind).where(
                                               PaymentEvent.intent == order.intent, PaymentEvent.kind.in_(REVIEW_EVENTS)))))
                                           if order.intent else [],
                                           "confirmation": consent.confirmation if consent else None,
                                           "consent": consent.terms if consent else None,
                                           "acceptedAt": consent.accepted_at if consent else None}))
        related = PaymentEvent.order_id == order.id
        if order.intent:
            related = or_(related, PaymentEvent.intent == order.intent)
        db.execute(delete(PaymentEvent).where(related))
    db.execute(delete(Ownership).where(Ownership.player_id == player_id))


def confirmation_text(order, consent, *, live=False):
    def utc(timestamp):
        return datetime.fromtimestamp(timestamp, timezone.utc).isoformat()

    items = [GAMES[game] + (" upgrade" if world == "life" else " · " + WORLDS[world])
             for game, world in order.items]
    payment = consent.terms.get("payment")
    total = [f"Total paid: £{order.amount // 100}.{order.amount % 100:02d} GBP"]
    if payment:
        total = [f"Game price: £{order.amount // 100}.{order.amount % 100:02d} GBP including applicable tax",
                 f"Total paid: {charged_total(payment)}",
                 "Sold through Link. See your Link receipt for payment and tax details."]
    return "\n".join([
        "Thank you for choosing Mystic Games!",
        "Your next adventure awaits.",
        "",
        "Your purchase",
        *("- " + item for item in items),
        *total,
        *([] if live else ["Staging test purchase. No real payment was taken."]),
        "",
        "We hope your adventures bring you many moments of joy, discovery and relaxation.",
        "Enjoy your magical journey!",
        "",
        "Order and contract details",
        "--------------------------",
        f"Order: {order.id}",
        f"Digital content supplied: {utc(epoch())}",
        ("Game provider: " if payment else "Trader: ") + TRADER,
        consent.address,
        f"For help, cancellation or statutory remedies: {SUPPORT}",
        "",
        f"Terms version: {consent.terms['termsVersion']}",
        f"Checkout consent version: {consent.terms['version']}",
        f"You confirmed both of the following at {utc(consent.accepted_at)}:",
        consent.terms["supplyText"],
        consent.terms["acknowledgementText"],
    ]) + "\n"


def install(app, *, provider, origin, get_db, session_ticket, begin_write, limit, insert, legal_address, send_mail):
    live = bool(getattr(provider, "live", False))
    terms = checkout_terms(live=live)
    managed = bool(getattr(provider, "managed", False))
    enabled = bool(provider and legal_address and getattr(provider, "checkout_enabled", not live)
                   and (not live or managed))

    def call(method, *args):
        try:
            return getattr(provider, method)(*args)
        except Exception:
            raise HTTPException(503, "Checkout could not be reached. Retry the existing order.") from None

    def identity(request, db, action):
        account = session_ticket(request, db)
        limit(request, action, account.id)
        return account.id

    def lock(request, db, player_id):
        db.rollback()
        begin_write(db)
        if session_ticket(request, db, lock=True).id != player_id:
            raise HTTPException(403, "Your sign-in has changed.")

    def email_confirmation(db, order_id):
        db.rollback()
        begin_write(db)
        consent = db.scalar(select(SupplyConsent).where(SupplyConsent.order_id == order_id).with_for_update())
        if not consent or not consent.confirmation or consent.emailed_at is not None:
            return
        order = db.get(Order, order_id)
        account = db.get(Player, order.player_id) if order else None
        if account is None:
            return
        email = account.email
        try:
            sent = send_mail(email, "purchase", consent.confirmation)
        except Exception:
            raise HTTPException(503, "Confirmation delivery failed and will be retried.") from None
        if sent is not False:
            consent.emailed_at = epoch()
        db.commit()

    @app.post("/commerce/confirmation/{order_id}/retry")
    def retry_confirmation(order_id: str, request: Request, db=Depends(get_db)):
        if not live:
            raise HTTPException(404, "Confirmation not found.")
        player_id = identity(request, db, "commerce-confirmation")
        order = db.get(Order, order_id)
        if not order or order.player_id != player_id or order.status != "fulfilled":
            raise HTTPException(404, "Confirmation not found.")
        email_confirmation(db, order_id)
        return {"message": "Confirmation delivery processed."}

    @app.get("/commerce/confirmation/{order_id}")
    def confirmation(order_id: str, request: Request, db=Depends(get_db)):
        player_id = identity(request, db, "commerce-read")
        order = db.get(Order, order_id)
        consent = db.get(SupplyConsent, order_id) if order and order.player_id == player_id else None
        if not consent or not consent.confirmation:
            raise HTTPException(404, "Purchase confirmation unavailable.")
        return PlainTextResponse(consent.confirmation, headers={
            "Content-Disposition": f'attachment; filename="mystic-order-{order.id}.txt"',
            "Cache-Control": "no-store",
        })

    @app.get("/commerce")
    def history(request: Request, purchases_only: bool = False, db=Depends(get_db)):
        player_id = identity(request, db, "commerce-read")
        query = select(Order).where(Order.player_id == player_id)
        if live:
            query = query.where(Order.amount > 0)
        if purchases_only:
            query = query.where(or_(Order.status == "fulfilled", Order.intent.is_not(None)))
        orders = list(db.scalars(query.order_by(Order.expires_at.desc(), Order.id).limit(30)))
        risks = list(db.scalars(select(PaymentEvent).where(PaymentEvent.intent.in_(
            [order.intent for order in orders if order.intent]), PaymentEvent.kind.in_(REVIEW_EVENTS))))
        confirmed = set(db.scalars(select(SupplyConsent.order_id).where(
            SupplyConsent.order_id.in_([order.id for order in orders]), SupplyConsent.confirmation.is_not(None))))
        refunded = {order.id for order in orders if (decision := refund_decision(db, order.id)) and
                    decision.action == "revoke"} if live else set()
        return {"checkout":enabled, "paidPlay":True,
                "checkoutTerms":terms, "production":live, "claims":provider is not None,
                "ownership":[{"game":game, "world":world, "source":source}
                             for (game, world), source in sorted(owned(db, player_id, production=live).items())],
                "pending":order_view(active) if (active := pending(db, player_id)) else None,
                "orders":[{**order_view(order), "status":"refunded" if order.id in refunded else order.status, "confirmation":order.id in confirmed, "reviewEvents": sorted({risk.kind for risk in risks if risk.intent == order.intent})}
                          for order in orders]}

    @app.post("/commerce/checkout")
    def checkout(payload: Checkout, request: Request, db=Depends(get_db)):
        player_id = identity(request, db, "commerce-checkout")
        if not enabled:
            raise HTTPException(503, "Checkout is currently unavailable.")
        lock(request, db, player_id)
        selection = payload.selection.model_dump()
        key = "games" if isinstance(payload.selection, Games) else "worlds"
        selection[key].sort()
        if managed:
            selection["managed_tax_code"] = provider.tax_code
        order = pending(db, player_id)
        if order and order.status == "review":
            raise HTTPException(409, "The current order is under review.")
        if order and order.selection != selection:
            raise HTTPException(409, "Finish or cancel the current checkout first.")
        if order and not db.get(SupplyConsent, order.id):
            raise HTTPException(409, f"This older checkout has no consent record. Cancel it or contact {SUPPORT} before starting again.")
        if not order:
            consent = payload.consent
            if consent is None or not (consent.immediate_supply and consent.acknowledge_loss):
                raise HTTPException(422, "Confirm both digital supply choices before continuing.")
            if consent.version != terms["version"] or consent.terms_version != terms["termsVersion"]:
                raise HTTPException(409, "Checkout terms have changed. Reload and read the current terms.")
            items, amount, label = quote(payload.selection, owned(db, player_id))
            order = Order(id=secrets.token_hex(24), player_id=player_id, selection=selection,
                          items=items, amount=amount, label=label,
                          catalogue=MANAGED_CATALOGUE if managed else DIRECT_CATALOGUE, status="creating",
                          expires_at=epoch()+45*60)
            db.add(order)
            db.flush()
            db.add(SupplyConsent(order_id=order.id, terms=terms, address=legal_address, accepted_at=epoch()))
        db.commit()
        if not order.session_id and epoch() >= order.expires_at - 30*60:
            # Stripe requires a minimum 30 minute session window at creation.
            # Uncertain creation is kept locked for operator reconciliation.
            raise HTTPException(409, f"This checkout needs reconciliation. Contact {SUPPORT}.")
        result = call("retrieve", order.session_id) if order.session_id else call("create", order, origin)
        if result.get("livemode") is not live or not session_reference(result.get("id"), live=live):
            raise HTTPException(503, "Checkout could not be verified.")
        lock(request, db, player_id)
        order = db.get(Order, order.id, populate_existing=True)
        if order.session_id and order.session_id != result["id"]:
            raise HTTPException(409, "Checkout needs reconciliation.")
        order.session_id = result["id"]
        if not session_matches(order, result, lines=False, live=live):
            raise HTTPException(503, "Checkout could not be verified.")
        if order.status in PENDING:
            if result.get("status") == "expired" and result.get("payment_status") == "unpaid":
                order.status = "expired"
            elif result.get("status") == "complete":
                order.status = "processing"
            elif order.status == "creating":
                order.status = "open"
        db.commit()
        url = result.get("url") if order.status == "open" and result.get("status") == "open" else None
        return {"order":order_view(order), "url":url if checkout_url(url, result["id"], live=live) else None}

    @app.post("/commerce/cancel")
    def cancel(request: Request, db=Depends(get_db)):
        if provider is None:
            raise HTTPException(503, "Checkout is unavailable." if live else "Test checkout is unavailable.")
        player_id = identity(request, db, "commerce-checkout")
        order = pending(db, player_id)
        if not order or order.status == "review" or not order.session_id:
            raise HTTPException(409, "There is no confirmed checkout to cancel.")
        order_id, session_id = order.id, order.session_id
        db.rollback()
        current = call("retrieve", session_id)
        if not session_matches(order, current, lines=True, live=live):
            raise HTTPException(503, "Checkout could not be verified.")
        if current.get("status") == "open" and current.get("payment_status") == "unpaid":
            call("expire", session_id)
            current = call("retrieve", session_id)
        lock(request, db, player_id)
        order = db.get(Order, order_id)
        if not session_matches(order, current, lines=False, live=live):
            raise HTTPException(503, "Checkout could not be verified.")
        if order.status in PENDING and current.get("status") == "expired" and current.get("payment_status") == "unpaid":
            order.status = "cancelled"
            db.commit()
        return order_view(order)

    @app.post("/commerce/claim")
    def claim(payload: Claim, request: Request, db=Depends(get_db)):
        if provider is None:
            raise HTTPException(503, "Checkout is unavailable." if live else "Test checkout is unavailable.")
        player_id = identity(request, db, "commerce-claim")
        lock(request, db, player_id)
        ownership = owned(db, player_id, production=live)
        game, world = payload.game, payload.world
        if (game, world) not in ownership and db.get(Ownership, (player_id, game, world)):
            raise HTTPException(409, f"Contact {SUPPORT} about this previous unlock.")
        if (game, world) in ownership:
            return {"source":ownership[(game, world)], "paidPlay":True}
        if (game, "life") not in ownership or pending(db, player_id):
            raise HTTPException(409, "Upgrade and resolve any pending checkout first.")
        claimed = any(ownership.get((game, item)) == "complimentary" for item in WORLDS)
        if claimed != (payload.method == "crystals"):
            raise HTTPException(409, "Choose your complimentary sanctuary first, then use crystals for further choices.")
        cost = 10 if claimed else 0
        if cost:
            wallet = db.get(EconomySave, (player_id, game, "life"))
            if not wallet or wallet.state["crystals"] < cost:
                raise HTTPException(409, "You need 10 earned crystals.")
            wallet.state = {**wallet.state, "crystals":wallet.state["crystals"]-cost}
            wallet.revision += 1
            wallet.mutation = secrets.token_hex(18)
            wallet.request_hash = "ownership-claim"
            db.add(CrystalClaim(player_id=player_id, game=game, world=world, cost=cost))
        upgrade = db.get(Ownership, (player_id, game, "life"))
        db.add(Ownership(player_id=player_id, game=game, world=world, source=payload.method,
                         order_id=upgrade.order_id if live and not claimed else None))
        db.commit()
        return {"source":payload.method, "paidPlay":True}

    def handle_event(event, db):
        kind = event.get("type")
        event_id = event.get("id")
        if event.get("livemode") is not live or not isinstance(event_id, str) or not event_id.startswith("evt_") or len(event_id) > 255:
            raise HTTPException(400, "Invalid test event.")
        if kind not in EVENTS:
            return {"received":True}
        previous = db.get(PaymentEvent, event_id)
        if previous:
            if previous.order_id and previous.kind in PAY_EVENTS:
                email_confirmation(db, previous.order_id)
            return {"received":True}
        obj = event.get("data", {}).get("object", {})
        if obj.get("livemode") is not live:
            raise HTTPException(400, "Invalid test object.")
        if kind in REVIEW_EVENTS:
            intent = obj.get("payment_intent")
            if not isinstance(intent, str) or not intent.startswith("pi_") or len(intent) > 255:
                raise HTTPException(400, "Missing payment reference.")
            # No unrelated charge evidence in the shared account. A managed
            # payment can arrive before the first Checkout event binds its ID.
            known = (db.scalar(select(Order.id).where(Order.intent == intent))
                     or db.scalar(select(RetainedPurchase.order_id).where(RetainedPurchase.payment_id == intent))
                     or db.scalar(select(PaymentEvent.id).where(PaymentEvent.intent == intent)))
            if not known:
                db.rollback()
                sessions = call("sessions_for_payment", intent)
                if (games_reference(obj) or sessions.get("has_more") is not False
                        or not isinstance(sessions.get("data"), list)
                        or any(games_reference(item) or item.get("payment_intent") != intent
                               or item.get("livemode") is not live
                               or db.scalar(select(Order.id).where(Order.session_id == item.get("id")))
                               for item in sessions["data"])):
                    raise HTTPException(503, "The payment cannot yet be reconciled.")
                if not sessions["data"] and (live or managed):
                    payment = call("payment", intent)
                    if (payment.get("id") != intent or payment.get("livemode") is not live
                            or games_reference(payment)):
                        raise HTTPException(503, "The payment cannot yet be reconciled.")
                return {"received":True}
            db.rollback()
            begin_write(db)
            payer_id = db.scalar(select(Order.player_id).where(Order.intent == intent))
            if payer_id:
                db.scalar(select(Player.id).where(Player.id == payer_id).with_for_update())
            archived = db.scalar(select(RetainedPurchase.order_id).where(RetainedPurchase.payment_id == intent))
            if archived and not (live or managed):
                return {"received":True}
            if live or managed or db.scalar(select(Order.catalogue).where(Order.intent == intent)) in MANAGED_CATALOGUES:
                if not payer_id and not archived:
                    raise HTTPException(503, "The payment cannot yet be reconciled.")
                financial = {key: obj[key] for key in ("amount", "amount_refunded", "currency", "refunded", "status", "presentment_details")
                             if key in obj}
                db.execute(insert(RefundEvidence).values(event_id=event_id, intent=intent, kind=kind,
                           observed_at=epoch(), details=financial).on_conflict_do_nothing(index_elements=["event_id"]))
                if archived:
                    db.commit()
                    return {"received":True}
            db.execute(insert(PaymentEvent).values(id=event_id, kind=kind, intent=intent)
                       .on_conflict_do_nothing(index_elements=["id"]))
            db.commit()
            return {"received":True}

        session_id = obj.get("id") or ""
        if not isinstance(session_id, str) or not session_reference(session_id, live=live):
            raise HTTPException(400, "Invalid checkout reference.")
        if (not games_reference(obj)
                and not db.scalar(select(Order.id).where(Order.session_id == session_id))
                and not db.scalar(select(RetainedPurchase.order_id).where(RetainedPurchase.checkout_id == session_id))):
            return {"received":True}
        metadata = obj.get("metadata")
        order_id = metadata.get("order") if isinstance(metadata, dict) else None
        if not isinstance(order_id, str) or len(order_id) != 48:
            raise HTTPException(503, "The order cannot yet be reconciled.")
        order = db.get(Order, order_id) if order_id else None
        if not order or not order.session_id:
            retained = db.get(RetainedPurchase, order_id) if order_id else None
            if retained and retained.checkout_id == session_id:
                return {"received":True}
            raise HTTPException(503, "The order cannot yet be reconciled.")
        if not session_matches(order, obj, lines=False, live=live):
            raise HTTPException(400, "The event does not match the stored order.")
        player_id = order.player_id
        db.rollback()
        current = call("retrieve", session_id)
        payment = None
        if (kind in PAY_EVENTS and obj.get("payment_status") == "paid"
                and current.get("payment_status") == "paid" and current.get("payment_intent")
                and (current.get("managed_payments") or {}).get("enabled")):
            payment = call("payment", current["payment_intent"])
        begin_write(db)
        db.scalar(select(Player).where(Player.id == player_id).with_for_update())
        order = db.get(Order, order_id)
        if order is None:
            return {"received":True}
        if not session_matches(order, current, lines=True, live=live):
            raise HTTPException(400, "Checkout items do not match the stored order.")
        intent = current.get("payment_intent")
        paid_event = (kind in PAY_EVENTS and obj.get("status") == "complete" and
                      obj.get("payment_status") == "paid")
        if ((order.intent and intent != order.intent) or
                (intent is not None and (not isinstance(intent, str) or
                                         not intent.startswith("pi_") or len(intent) > 255)) or
                (paid_event and (not intent or obj.get("payment_intent") != intent))):
            raise HTTPException(400, "Checkout payment reference does not match.")
        record = None
        if paid_event and current.get("payment_status") == "paid" and order.catalogue in MANAGED_CATALOGUES:
            record = payment_record(order, obj, current, payment or {})
            if not record:
                raise HTTPException(400, "Payment evidence does not match Checkout.")
        saved = db.scalar(insert(PaymentEvent).values(id=event_id, kind=kind, order_id=order_id, intent=intent)
                          .on_conflict_do_nothing(index_elements=["id"]).returning(PaymentEvent.id))
        if not saved:
            db.rollback()
            if kind in PAY_EVENTS:
                email_confirmation(db, order_id)
            return {"received":True}
        if current.get("status") == "complete" and current.get("payment_status") == "paid" and intent:
            if paid_event and order.status != "fulfilled":
                order.intent = intent
                consent = db.get(SupplyConsent, order.id)
                risk = db.scalar(select(PaymentEvent.id).where(PaymentEvent.intent == intent,
                                 PaymentEvent.kind.in_(REVIEW_EVENTS)).limit(1))
                ownership = owned(db, player_id)
                if consent is None or risk or any(tuple(item) in ownership for item in order.items):
                    order.status = "review"
                else:
                    for game, world in order.items:
                        db.add(Ownership(player_id=player_id, game=game, world=world, source="checkout", order_id=order.id))
                        if world == "life":
                            db.execute(insert(Library).values(id=secrets.token_hex(24), player_id=player_id, game=game)
                                       .on_conflict_do_nothing(index_elements=["player_id", "game"]))
                    order.status = "fulfilled"
                    if record:
                        consent.terms = {**consent.terms, "payment": record}
                    consent.confirmation = confirmation_text(order, consent, live=live)
        elif order.status in PENDING:
            if current.get("status") == "expired" and current.get("payment_status") == "unpaid":
                order.status = "expired"
            elif kind == "checkout.session.async_payment_failed" and current.get("payment_status") == "unpaid":
                order.status = "failed"
            elif current.get("status") == "complete":
                order.status = "processing"
        db.commit()
        if kind in PAY_EVENTS:
            email_confirmation(db, order_id)
        return {"received":True}

    @app.post("/commerce/webhook")
    async def webhook(request: Request, db=Depends(get_db)):
        if provider is None:
            raise HTTPException(404)
        chunks = bytearray()
        async for part in request.stream():
            if len(chunks) + len(part) > 256 * 1024:
                raise HTTPException(413, "Webhook body is too large.")
            chunks.extend(part)
        try:
            event = provider.event(bytes(chunks), request.headers.get("stripe-signature", ""))
        except (ValueError, SignatureVerificationError):
            raise HTTPException(400, "Invalid webhook signature or body.") from None
        return await run_in_threadpool(handle_event, event, db)
