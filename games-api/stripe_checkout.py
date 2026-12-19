"""Games-only Stripe Checkout. No credentials are loaded implicitly."""
import re

import stripe

EVENTS = {
    "checkout.session.completed", "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed", "checkout.session.expired",
    "refund.created", "refund.updated", "refund.failed", "charge.dispute.updated",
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


# Operator-selected classification for permanent game access and add-ons.
GAME_TAX_CODE = "txcd_10201000"

# Stripe charge units, not payout units. https://docs.stripe.com/currencies
ZERO_DECIMAL = frozenset("bif clp djf gnf jpy kmf krw mga pyg rwf vnd vuv xaf xof xpf".split())
SCALED_WHOLE = {"isk", "ugx"}
THREE_DECIMAL = {"bhd", "iqd", "jod", "kwd", "lyd", "omr", "tnd"}


def charged_total(payment):
    """Format the verified payment without rounding or converting exchange rates."""
    currency, amount = payment["currency"], payment["amount"]
    if currency in SCALED_WHOLE:
        amount, fraction = divmod(amount, 100)
        if fraction:
            raise ValueError("Invalid whole-unit charge.")
        return f"{amount} {currency.upper()}"
    if currency in ZERO_DECIMAL:
        return f"{amount} {currency.upper()}"
    digits = 3 if currency in THREE_DECIMAL else 2
    whole, fraction = divmod(amount, 10 ** digits)
    return f"{whole}.{fraction:0{digits}d} {currency.upper()}"


class StripeCheckout:
    def __init__(self, key, webhook_secret, *, live=False, managed="0", approved_code=""):
        self.live = live
        self.managed = live or managed != "0"
        self.tax_code = approved_code if managed == "1" and approved_code == GAME_TAX_CODE else None
        self.checkout_enabled = not self.managed or self.tax_code is not None
        prefixes = ("rk_live_",) if live else ("rk_test_", "sk_test_")
        if not key.startswith(prefixes) or not webhook_secret.startswith("whsec_"):
            raise ValueError("A mode-specific Stripe key and webhook signing secret are required.")
        self.client = stripe.StripeClient(key, max_network_retries=2,
                                          stripe_version="2026-11-18.endive")
        self.webhook_secret = webhook_secret

    def event(self, body, signature):
        return stripe.Webhook.construct_event(body, signature, self.webhook_secret).to_dict()

    def create(self, order, origin):
        if not self.checkout_enabled or self.tax_code != order.selection.get("managed_tax_code"):
            raise ValueError("Games checkout configuration is not approved for this order.")
        product = {"name": order.label, "metadata": order.metadata_fields()}
        price = {"currency": "gbp", "unit_amount": order.amount, "product_data": product}
        params = {
            "mode": "payment", "client_reference_id": order.id, "metadata": order.metadata_fields(),
            "expires_at": order.expires_at,
            "success_url": origin + "/platform-preview/my-games.html?checkout=returned#order=" + order.id,
            "cancel_url": origin + "/platform-preview/my-games.html?checkout=cancelled",
            "integration_identifier": "mystic-checkout-kprzdfwm",
            "line_items": [{"quantity": 1, "price_data": price}],
        }
        if self.managed:
            product["tax_code"] = self.tax_code
            price["tax_behavior"] = "inclusive"
            params["managed_payments"] = {"enabled": True}
            params["payment_intent_data"] = {"metadata": order.metadata_fields()}
        else:
            params["adaptive_pricing"] = {"enabled": False}
        return self.client.v1.checkout.sessions.create(
            params, options={"idempotency_key": "mystic:" + order.id}).to_dict()

    def sessions_for_payment(self, intent):
        return self.client.v1.checkout.sessions.list({"payment_intent": intent, "limit": 2}).to_dict()

    def payment(self, intent):
        return self.client.v1.payment_intents.retrieve(intent).to_dict()

    def retrieve(self, session_id):
        return self.client.v1.checkout.sessions.retrieve(session_id, {
            "expand": ["line_items.data.price.product"],
        }).to_dict()

    def expire(self, session_id):
        self.client.v1.checkout.sessions.expire(session_id)


def games_reference(obj):
    """Recognise both legacy Games references and new namespaced metadata."""
    meta = obj.get("metadata") or {}
    return (not isinstance(meta, dict) or meta.get("platform") == "mystic_games"
            or {"player", "catalogue", "quote"} <= meta.keys()
            or any(re.fullmatch(r"[a-f0-9]{48}", str(value)) for value in
                   (meta.get("order"), obj.get("client_reference_id"))))


def presentment(obj, base):
    details = obj.get("presentment_details")
    if details is None:
        return ("gbp", base)
    if not isinstance(details, dict):
        return None
    amount, currency = details.get("presentment_amount"), details.get("presentment_currency")
    # Stripe determines the available currencies. All three sources must agree.
    if (type(amount) is not int or not 0 < amount < 10**8 or not isinstance(currency, str)
            or not re.fullmatch("[a-z]{3}", currency) or currency in ("xxx", "xts")
            or (currency in SCALED_WHOLE and amount % 100)):
        return None
    if currency == "gbp" and amount != base:
        return None
    return currency, amount


def managed_session(order, session, line=None):
    """Adaptive Pricing keeps integration amounts in GBP, including inclusive tax."""
    code = order.selection.get("managed_tax_code")
    if code != GAME_TAX_CODE or (session.get("managed_payments") or {}).get("enabled") is not True:
        return False
    auto = session.get("automatic_tax") or {}
    totals = session.get("total_details") or {}
    tax = totals.get("amount_tax")
    if (auto.get("enabled") is not True or type(tax) is not int or not 0 <= tax <= order.amount
            or totals.get("amount_discount") != 0 or totals.get("amount_shipping") not in (0, None)
            or not presentment(session, order.amount)):
        return False
    if session.get("payment_status") == "paid":
        customer = session.get("customer_details")
        address = customer.get("address") if isinstance(customer, dict) else None
        country = address.get("country") if isinstance(address, dict) else None
        if (auto.get("status") != "complete" or not isinstance(country, str)
                or not re.fullmatch("[A-Z]{2}", country) or country == "ZZ"):
            return False
    if line is None:
        return True
    price = line["price"]
    product = price["product"]
    return (line.get("currency") == "gbp" and line.get("amount_subtotal") == order.amount
            and line.get("amount_discount") == 0 and line.get("amount_tax") == tax
            and price.get("tax_behavior") == "inclusive" and price.get("type") == "one_time"
            and product.get("tax_code") == code and product.get("name") == order.label)


def payment_record(order, event, current, payment):
    """Never infer a conversion rate. Require agreement across signed and retrieved evidence."""
    charged = presentment(current, order.amount)
    if (not charged or payment.get("id") != current.get("payment_intent")
            or payment.get("livemode") is not current["livemode"] or payment.get("status") != "succeeded"
            or (payment.get("managed_payments") or {}).get("enabled") is not True
            or payment.get("metadata") != order.metadata_fields() or payment.get("currency") != "gbp"
            or payment.get("amount") != order.amount or payment.get("amount_received") != order.amount
            or presentment(event, order.amount) != charged or presentment(payment, order.amount) != charged
            or event["total_details"]["amount_tax"] != current["total_details"]["amount_tax"]
            or event["customer_details"]["address"]["country"] != current["customer_details"]["address"]["country"]):
        return None
    return {"currency": charged[0], "amount": charged[1], "taxGBPMinor": current["total_details"]["amount_tax"]}
