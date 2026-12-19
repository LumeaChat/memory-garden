"""Focused feature-freeze checks with an in-memory Games database."""
from pathlib import Path
from types import SimpleNamespace

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app import Base, EconomySave, Player
from commerce import Order, Ownership, RefundEvidence, owned
from migrate import upgrade
from production_operations import decide
from staging_site import production_legal
from stripe_checkout import checkout_url


def test_full_bundle_refund_leaves_independent_access_and_progress():
    engine = create_engine("sqlite://")
    upgrade(engine)
    with Session(engine) as db, db.begin():
        db.add(Player(id="player", email="player@example.test", password="fixture"))
        db.flush()
        db.add(Order(id="order", player_id="player", items=[["memory", "life"], ["treasures", "life"]],
                     selection={}, amount=299, label="Bundle", catalogue=1, status="fulfilled",
                     expires_at=1, session_id="cs_live_fixture", intent="pi_fixture"))
        db.flush()
        db.add_all([
            Ownership(player_id="player", game=game, world=world, source=source, order_id=order)
            for game, world, source, order in (
                ("memory", "life", "checkout", "order"), ("treasures", "life", "checkout", "order"),
                ("memory", "moon", "complimentary", "order"), ("memory", "forest", "crystals", None),
                ("treasures", "tropical", "checkout", None),
            )
        ])
        db.add(EconomySave(player_id="player", game="memory", sanctuary="life", revision=3,
                           mutation="fixture", request_hash="fixture", state={"completed": 180, "crystals": 8}))
        db.add(RefundEvidence(event_id="evt_fixture", intent="pi_fixture", kind="charge.refunded", observed_at=1,
                              details={"refunded": True, "amount":299, "currency":"gbp", "amount_refunded":299}))
        db.flush()
        args = SimpleNamespace(order="order", evidence="evt_fixture", action="revoke", operator="operator", case="case")
        decide(db, args)
        decide(db, args)
        assert owned(db, "player", production=True) == {("memory","forest"):"crystals", ("treasures","tropical"):"checkout"}
        assert owned(db, "player")[("memory","life")] == "checkout"
        assert db.get(EconomySave, ("player","memory","life")).state == {"completed":180,"crystals":8}


def test_exact_checkout_mode_and_production_legal():
    url = "https://checkout.stripe.com/c/pay/cs_live_fixture#fixture"
    assert checkout_url(url, "cs_live_fixture", live=True)
    assert not checkout_url(url, "cs_live_fixture")
    assert not checkout_url(url, "cs_live_different", live=True)
    assert not checkout_url(url.replace("stripe.com", "stripe.com.example.test"), "cs_live_fixture", live=True)
    root = Path(__file__).resolve().parents[1] / "platform-preview"
    terms = production_legal("terms.html", (root / "terms.html").read_text(), "")
    assert "We consider other refund requests individually" in terms
    assert "Staging draft" not in terms
    assert "sold through Link" in terms and "merchant of record" in terms
    privacy = production_legal("privacy.html", (root / "privacy.html").read_text(), "Providers <approved>")
    assert "preset avatar" in privacy and "Link provides" in privacy
    assert "&lt;approved&gt;" in privacy
    assert "approved staging recipients" not in privacy
