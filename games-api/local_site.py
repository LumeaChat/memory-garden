"""Loopback-only site assembly for browser tests with injected fake mail."""
from staging_site import create_staging_site


def create_site(database_url, origin, send_mail, *, checkout_provider=None,
                verified_timing=False, timing_clock=None, legal_address="1 Example Street, Test Town, UK"):
    return create_staging_site(
        database_url, origin, send_mail, checkout_provider=checkout_provider, testing=True,
        verified_timing=verified_timing, timing_clock=timing_clock, legal_address=legal_address,
    )
