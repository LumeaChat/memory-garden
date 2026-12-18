from sqlalchemy import select
from sqlalchemy.orm import Session

from app import PendingEmail, Player, PlayerProfile, Ticket
from commerce import Order, RetainedPurchase, SupplyConsent
from test_accounts import ORIGIN, PASSWORD, client, post, service, token, verify_player
from test_commerce import checkout, commerce_service, signed_event
from fastapi.testclient import TestClient


def test_private_profile_settings_and_session_revocation(service):
    app, inbox, engine, _ = service
    with client(app) as owner, client(app) as other, client(app) as second, client(app) as anonymous:
        assert anonymous.get("/profile").status_code == 401
        verify_player(owner, inbox, "owner@example.com")
        verify_player(other, inbox, "other@example.com")
        assert post(second, "login", email="owner@example.com", password=PASSWORD).status_code == 200
        assert post(owner, "profile", display_name="Willow", avatar_id="avatar-99").status_code == 422
        assert post(owner, "profile", display_name="Willow", avatar_id="avatar-12").status_code == 200
        assert second.get("/profile").json()["displayName"] == "Willow"
        assert second.get("/profile").json()["avatarId"] == "avatar-12"
        assert len(second.get("/profile").json()["avatarIds"]) == 16
        assert other.get("/profile").json()["displayName"] == ""
        assert other.get("/profile").json()["email"] == "other@example.com"
        assert post(owner, "profile/email", email="updated@example.com", current_password="wrong").status_code == 403
        assert post(owner, "profile/email", email="other@example.com", current_password=PASSWORD).status_code == 409
        assert post(owner, "profile/email", email="updated@example.com", current_password=PASSWORD).status_code == 202
        assert owner.get("/profile").json()["email"] == "owner@example.com"
        assert inbox[-1][0:2] == ("updated@example.com", "email-change")
        assert "/profile.html#email-change=" in inbox[-1][2]
        verification = token(inbox[-1])
        assert post(anonymous, "profile/email/verify", token=verification).status_code == 200
        assert post(anonymous, "profile/email/verify", token=verification).status_code == 400
        assert owner.get("/profile").status_code == second.get("/profile").status_code == 401
        assert post(owner, "login", email="updated@example.com", password=PASSWORD).status_code == 200
        assert post(owner, "profile/email", email="pending@example.com", current_password=PASSWORD).status_code == 202
        stale_token = token(inbox[-1])
        assert post(owner, "profile/password", current_password=PASSWORD, new_password="a new disposable password").status_code == 200
        assert post(anonymous, "profile/email/verify", token=stale_token).status_code == 400
        assert owner.get("/profile").status_code == 401
        assert post(owner, "login", email="updated@example.com", password=PASSWORD).status_code == 401
        assert post(owner, "login", email="updated@example.com", password="a new disposable password").status_code == 200
        assert owner.get("/profile").json()["avatarId"] == "avatar-12"
        with Session(engine) as db:
            assert db.scalars(select(PendingEmail)).all() == []


def test_account_deletion_keeps_only_restricted_purchase_record(commerce_service):
    app, inbox, provider, engine = commerce_service
    with client(app) as owner, client(app) as other, client(app) as second, TestClient(app, base_url=ORIGIN) as webhook:
        verify_player(owner, inbox, "deleting@example.com")
        verify_player(other, inbox, "other@example.com")
        assert post(second, "login", email="deleting@example.com", password=PASSWORD).status_code == 200
        assert post(owner, "profile", display_name="Willow", avatar_id="avatar-01").status_code == 200
        order = checkout(owner, "memory").json()["order"]
        assert post(owner, "profile/delete", current_password=PASSWORD, confirm=False).status_code == 422
        assert post(owner, "profile/delete", current_password="wrong", confirm=True).status_code == 403
        assert post(owner, "profile/delete", current_password=PASSWORD, confirm=True).status_code == 409
        paid = provider.pay(order)
        assert signed_event(webhook, paid).status_code == 200
        assert owner.get("/commerce/confirmation/" + order["id"]).status_code == 200
        assert other.get("/commerce/confirmation/" + order["id"]).status_code == 404
        assert post(owner, "profile/delete", current_password=PASSWORD, confirm=True).status_code == 200
        assert owner.get("/profile").status_code == second.get("/profile").status_code == 401
        assert signed_event(webhook, paid).status_code == 200
        with Session(engine) as db:
            assert db.scalar(select(Player).where(Player.email == "deleting@example.com")) is None
            assert db.scalars(select(PlayerProfile)).all() == []
            assert db.get(Order, order["id"]) is None
            assert db.get(SupplyConsent, order["id"]) is None
            kept = db.get(RetainedPurchase, order["id"])
            assert kept.record["amount"] == 199
            assert "deleting@example.com" not in repr(kept.record)
            assert "Willow" not in repr(kept.record)
            assert len(list(db.scalars(select(Ticket)))) == 1
        assert post(owner, "register", email="deleting@example.com", password=PASSWORD).status_code == 202


def test_registration_avatar_selection_skip_and_invalid_ids(service):
    app, inbox, _, _ = service
    with client(app) as chosen, client(app) as skipped, client(app) as anonymous:
        assert anonymous.get("/profile").status_code == 401
        selection = {"email": "avatar@example.com", "password": PASSWORD}
        for invalid in ("avatar-00", "avatar-17", "https://example.com/avatar.jpg", 16):
            assert post(chosen, "register", **selection, avatar_id=invalid).status_code == 422
        assert not inbox
        assert post(chosen, "register", **selection, avatar_id="avatar-16").status_code == 202
        assert post(chosen, "register", **selection, avatar_id="avatar-15").status_code == 202
        assert len(inbox) == 1
        assert post(chosen, "verify", token=token(inbox[-1])).status_code == 200
        assert post(chosen, "login", **selection).status_code == 200
        assert chosen.get("/profile").json()["avatarId"] == "avatar-16"
        assert post(chosen, "profile", display_name="", avatar_id="avatar-01").status_code == 200
        assert chosen.get("/profile").json()["avatarId"] == "avatar-01"
        skip = {"email": "skip-avatar@example.com", "password": PASSWORD}
        assert post(skipped, "register", **skip, avatar_id=None).status_code == 202
        assert post(skipped, "verify", token=token(inbox[-1])).status_code == 200
        assert post(skipped, "login", **skip).status_code == 200
        assert skipped.get("/profile").json()["avatarId"] is None


def test_registration_display_name_is_optional_and_independent_of_avatar(service):
    app, inbox, _, _ = service
    with client(app) as chosen, client(app) as skipped:
        first = {"email": "duplicate-name-one@example.com", "password": PASSWORD}
        second = {"email": "duplicate-name-two@example.com", "password": PASSWORD}
        for invalid in ("x" * 41, "No\u0000Name"):
            assert post(chosen, "register", **first, display_name=invalid).status_code == 422
        assert not inbox
        assert post(chosen, "register", **first, display_name="  Willow  ", avatar_id="avatar-16").status_code == 202
        assert post(chosen, "register", **first, display_name="Unwanted change").status_code == 202
        assert len(inbox) == 1
        assert post(chosen, "verify", token=token(inbox[-1])).status_code == 200
        assert post(skipped, "register", **second, display_name="Willow", avatar_id=None).status_code == 202
        assert post(skipped, "verify", token=token(inbox[-1])).status_code == 200
        for browser, credentials, avatar in ((chosen, first, "avatar-16"), (skipped, second, None)):
            assert post(browser, "login", **credentials).status_code == 200
            profile = browser.get("/profile").json()
            assert profile["email"] == credentials["email"]
            assert profile["displayName"] == "Willow"
            assert profile["avatarId"] == avatar
