"""Isolated test-mode Stripe Checkout. No credentials are loaded implicitly."""
import re

import stripe

EVENTS = {
    "checkout.session.completed", "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed", "checkout.session.expired",
    "charge.refunded", "charge.dispute.created", "charge.dispute.closed",
}


def session_reference(session_id, *, live=False):
    prefix = "cs_live_" if live else "cs_test_"
    return isinstance(session_id, str) and re.fullmatch(prefix + r"[A-Za-z0-9]+", session_id) is not None


def checkout_url(url, session_id, *, live=False):
    """Allow only the observed hosted Checkout routes for this exact sandbox session."""
    if not isinstance(url, str) or not session_reference(session_id, live=live):
        return False
    match = re.fullmatch(r"https://checkout\.stripe\.com/[cg]/pay/(cs_(?:test|live)_[a-zA-Z0-9]+)(?:[?#][^\s\\]*)?", url)
    return bool(match and match[1] == session_id)


class StripeCheckout:
    def __init__(self, key, webhook_secret, *, live=False):
        self.live = live
        prefixes = ("rk_live_",) if live else ("rk_test_", "sk_test_")
        if not key.startswith(prefixes) or not webhook_secret.startswith("whsec_"):
            raise ValueError("A mode-specific Stripe key and webhook signing secret are required.")
        self.client = stripe.StripeClient(key, max_network_retries=2,
                                          stripe_version="2026-11-18.endive")
        self.webhook_secret = webhook_secret

    def event(self, body, signature):
        return stripe.Webhook.construct_event(body, signature, self.webhook_secret).to_dict()

    def create(self, order, origin):
        return self.client.v1.checkout.sessions.create({
            "mode": "payment", "client_reference_id": order.id, "metadata": order.metadata_fields(),
            "expires_at": order.expires_at,
            "success_url": origin + "/platform-preview/my-games.html?checkout=returned#order=" + order.id,
            "cancel_url": origin + "/platform-preview/my-games.html?checkout=cancelled",
            "adaptive_pricing": {"enabled": False},
            "integration_identifier": "mystic-checkout-kprzdfwm",
            "line_items": [{"quantity": 1, "price_data": {"currency": "gbp", "unit_amount": order.amount,
                "product_data": {"name": order.label, "metadata": order.metadata_fields()}}}],
        }, options={"idempotency_key": "mystic:" + order.id}).to_dict()

    def retrieve(self, session_id):
        return self.client.v1.checkout.sessions.retrieve(session_id, {
            "expand": ["line_items.data.price.product"],
        }).to_dict()

    def expire(self, session_id):
        self.client.v1.checkout.sessions.expire(session_id)
