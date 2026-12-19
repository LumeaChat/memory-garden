"""Isolated test-mode Stripe Checkout. No credentials are loaded implicitly."""
import re

import stripe

EVENTS = {
    "checkout.session.completed", "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed", "checkout.session.expired",
    "charge.refunded", "charge.dispute.created", "charge.dispute.closed",
}


def checkout_url(url, session_id):
    """Allow only the observed hosted Checkout routes for this exact sandbox session."""
    if not isinstance(url, str):
        return False
    match = re.fullmatch(r"https://checkout\.stripe\.com/[cg]/pay/(cs_test_[a-zA-Z0-9]+)(?:[?#][^\s\\]*)?", url)
    return bool(match and match[1] == session_id)


class StripeCheckout:
    def __init__(self, key, webhook_secret):
        if not key.startswith(("rk_test_", "sk_test_")) or not webhook_secret.startswith("whsec_"):
            raise ValueError("An isolated Stripe test key and webhook signing secret are required.")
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
