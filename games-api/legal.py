"""Versioned legal text shared by checkout, registration and receipts."""
import os

TERMS_VERSION = "2026-12-18-draft-3"
PRIVACY_VERSION = "2026-12-18-draft-2"
LIVE_TERMS_VERSION = "2026-12-19-production-1"
LIVE_PRIVACY_VERSION = "2026-12-19-production-1"
SUPPLY_VERSION = "2026-12-18-1"
SUPPLY_TEXT = "I expressly consent to Mystic Games supplying the digital content immediately, before the 14-day cancellation period ends."
ACKNOWLEDGEMENT_TEXT = "I acknowledge that I lose my right to cancel for a change of mind once supply begins. My statutory rights for faulty, misdescribed or undelivered content still apply."
SUPPORT = "support@lumealuminaries.com"
TRADER = "Mireille Lepelblad, trading as Mystic Games"
ADDRESS_PLACEHOLDER = "[to be supplied privately before launch]"


def business_address(value=None):
    value = (os.environ.get("LUMEA_LUM_BUSINESS_ADDRESS", "") if value is None else value).strip()
    if not value or value == ADDRESS_PLACEHOLDER or len(value) > 1000:
        return None
    if not any(character.isalnum() for character in value):
        return None
    return value


def checkout_terms(*, live=False):
    return {"termsVersion": LIVE_TERMS_VERSION if live else TERMS_VERSION, "version": SUPPLY_VERSION,
            "supplyText": SUPPLY_TEXT, "acknowledgementText": ACKNOWLEDGEMENT_TEXT}
