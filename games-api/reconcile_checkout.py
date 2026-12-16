"""Bind a recovered test Checkout Session, then wait for a signed event to fulfill it."""
import argparse
import os

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import Player, make_engine
from commerce import Order, PENDING, session_matches
from stripe_checkout import StripeCheckout


def reconcile(db, provider, order_id, session_id):
    if not session_id.startswith("cs_test_"):
        raise ValueError("A test Checkout Session is required.")
    checkout = provider.retrieve(session_id)
    order = db.get(Order, order_id)
    if not order:
        raise ValueError("The order was not found.")
    player_id = order.player_id
    db.rollback()
    if db.bind.dialect.name == "sqlite":
        db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    db.scalar(select(Player).where(Player.id == player_id).with_for_update())
    order = db.get(Order, order_id)
    if order.session_id and order.session_id != session_id:
        raise ValueError("The order already has a different Checkout Session.")
    order.session_id = session_id
    if not session_matches(order, checkout, lines=True):
        raise ValueError("Checkout does not match the stored order.")
    if order.status in PENDING:
        if checkout["status"] == "expired" and checkout["payment_status"] == "unpaid":
            order.status = "expired"
        elif checkout["status"] == "complete":
            order.status = "processing"
        else:
            order.status = "open"
    db.commit()
    return order.status


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("order")
    parser.add_argument("session")
    args = parser.parse_args()
    try:
        provider = StripeCheckout(os.environ["MYSTIC_STRIPE_TEST_KEY"],os.environ["MYSTIC_STRIPE_WEBHOOK_SECRET"])
        engine = make_engine(os.environ["MYSTIC_DATABASE_URL"])
        with Session(engine) as db:
            status = reconcile(db,provider,args.order,args.session)
    except Exception:
        parser.exit(1, "Reconciliation failed. Check isolated test configuration and provider records.\n")
    print("Reconciled order status:",status)
