"""Private operator actions on the production Games database only. No provider writes."""
import argparse
import os
import re
import secrets
from datetime import date, datetime, timezone

from sqlalchemy import delete, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app import Player, make_engine
from stripe_checkout import presentment
from commerce import (Order, PaymentEvent, RefundDecision, RefundEvidence, RetainedPurchase,
                      SupplyConsent, epoch, refund_decision)


def locked_order(db, order_id):
    order = db.get(Order, order_id)
    if order:
        db.scalar(select(Player).where(Player.id == order.player_id).with_for_update())
        return db.get(Order, order_id, populate_existing=True)
    return None


def decide(db, args):
    order = locked_order(db, args.order)
    archived = None if order else db.scalar(select(RetainedPurchase)
                                           .where(RetainedPurchase.order_id == args.order).with_for_update())
    if not ((order and order.status == "fulfilled") or archived):
        raise ValueError("A fulfilled order or its archived record is required.")
    intent = order.intent if order else archived.payment_id
    amount = order.amount if order else archived.record["amount"]
    evidence = db.get(RefundEvidence, args.evidence)
    if not intent or not evidence or evidence.intent != intent:
        raise ValueError("Evidence must belong to this order's original payment.")
    previous = refund_decision(db, args.order)
    if previous and previous.action == args.action:
        if previous.evidence_id == args.evidence:
            return
        raise ValueError("A decision of this type already applies.")
    details = evidence.details
    consent = db.get(SupplyConsent, args.order) if order else None
    terms = (consent.terms if consent else {}) if order else (archived.record.get("consent") or {})
    payment = terms.get("payment")
    if payment and details.get("presentment_details") is not None:
        if presentment(details, amount) != (payment["currency"], payment["amount"]):
            raise ValueError("Refund presentment does not match the confirmed payment.")
    if not (evidence.kind == "charge.refunded" and details.get("refunded") is True
            and details.get("currency") == "gbp" and details.get("amount") == amount
            and details.get("amount_refunded") == amount):
        raise ValueError("Only confirmed full-order refunds can revoke access.")
    db.add(RefundDecision(id=secrets.token_hex(24), order_id=args.order, evidence_id=args.evidence,
                          action=args.action, operator=args.operator, case_ref=args.case,
                          recorded_at=max(epoch(), previous.recorded_at + 1 if previous else 0)))


def purge(db, args):
    # The operator supplies the legally approved start of this individual record's clock.
    start = date.fromisoformat(args.clock_start)
    try:
        deadline = start.replace(year=start.year + 6)
    except ValueError:
        deadline = start.replace(year=start.year + 6, day=28)
    if date.today() < deadline:
        raise ValueError("The six-year retention period has not ended.")
    order = locked_order(db, args.order)
    archived = None if order else db.scalar(select(RetainedPurchase)
                                           .where(RetainedPurchase.order_id == args.order).with_for_update())
    if not order and not archived:
        raise ValueError("Order not found.")
    consent = db.get(SupplyConsent, args.order) if order else None
    earliest = (consent.accepted_at if consent else order.expires_at - 45*60) if order else archived.record.get("acceptedAt")
    if earliest is None or start < datetime.fromtimestamp(earliest, timezone.utc).date():
        raise ValueError("The clock cannot start before the verified transaction date.")

    if order and order.status not in {"fulfilled", "expired", "cancelled", "failed"}:
        raise ValueError("Unresolved order.")
    intent = order.intent if order else archived.payment_id
    if not args.apply:
        print("Eligible by supplied date. No write requested.")
        return
    if intent:
        db.execute(delete(RefundEvidence).where(RefundEvidence.intent == intent))
        db.execute(delete(PaymentEvent).where(PaymentEvent.intent == intent))
    db.execute(delete(PaymentEvent).where(PaymentEvent.order_id == args.order))
    if archived:
        db.delete(archived)
        db.execute(delete(RefundDecision).where(RefundDecision.order_id == args.order))
    else:
        db.execute(delete(SupplyConsent).where(SupplyConsent.order_id == args.order))
        # Keep item provenance and the effective entitlement decision for the active account.
        order.intent = order.session_id = None
        order.amount = 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    decision = commands.add_parser("refund")
    decision.add_argument("order")
    decision.add_argument("action", choices=["revoke"])
    decision.add_argument("--evidence", required=True)
    decision.add_argument("--case", required=True)
    decision.add_argument("--operator", required=True)
    retention = commands.add_parser("purge")
    retention.add_argument("order")
    retention.add_argument("--clock-start", required=True)
    retention.add_argument("--no-hold-confirmed", action="store_true", required=True)
    retention.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-f0-9]{48}", args.order):
        parser.error("Use an internal order reference.")
    if args.command == "refund" and not all(re.fullmatch(r"[\w.-]{1,120}", value) for value in (args.case, args.operator)):
        parser.error("Use opaque case and operator identifiers.")
    url = os.environ["MYSTIC_PRODUCTION_DATABASE_URL"]
    target = make_url(url)
    if (target.database, target.username, target.query.get("sslmode")) != (
            "mystic_games_production", "mystic_games_prod_runtime", "verify-full"):
        parser.error("A TLS-verified production Games runtime connection is required.")
    with Session(make_engine(url)) as db, db.begin():
        identity = db.execute(text("SELECT current_database(), current_user")).one()
        if tuple(identity) != ("mystic_games_production", "mystic_games_prod_runtime"):
            parser.error("Unexpected production database or role.")
        (decide if args.command == "refund" else purge)(db, args)


if __name__ == "__main__":
    main()
