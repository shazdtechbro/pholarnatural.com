"""CAD catalogue, USD charge: the official exchange rate used to convert at checkout.

Bachs charges cards in USD only, while the catalogue is priced in CAD. Every Bachs purchase
therefore records the exact rate it was converted at, the rate's publication date and its
source, alongside the USD amount sent to Bachs. That record — never a fresh lookup — is what
webhooks are verified against and what refunds are converted back with.

Source: Bank of Canada daily average USD/CAD (series FXUSDCAD, "Canadian dollars per US
dollar"), published each business day. Checkout fails closed: if no sufficiently recent rate
is available, no checkout is created. A guessed or stale rate is never used.
"""
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
import threading

import httpx
from fastapi import HTTPException

from app.core.config import settings

SOURCE = "Bank of Canada"
VALET_URL = "https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?recent=1"
REFRESH_AFTER = timedelta(hours=1)
# Sanity bounds for CAD per USD. Outside this band the feed is treated as broken, not trusted.
MIN_RATE, MAX_RATE = Decimal("0.80"), Decimal("2.50")
RATE_PLACES = Decimal("0.000001")

_KEYS = ("fx_usdcad_rate", "fx_usdcad_date")


class FxUnavailable(Exception):
    """No trustworthy rate: refuse to price a USD charge."""


@dataclass(frozen=True)
class Rate:
    cad_per_usd: Decimal
    published: date
    source: str = SOURCE


_lock = threading.Lock()
_cache: dict = {"rate": None, "checked": None}


def _valid(rate: Rate) -> bool:
    today = datetime.now(timezone.utc).date()
    return (
        MIN_RATE <= rate.cad_per_usd <= MAX_RATE
        and rate.published <= today + timedelta(days=1)
        and (today - rate.published).days <= settings.FX_MAX_RATE_AGE_DAYS
    )


def fetch_rate() -> Rate:
    """Fetch the latest published rate. Raises FxUnavailable on any doubt."""
    try:
        with httpx.Client(timeout=8, follow_redirects=False) as client:
            response = client.get(VALET_URL, headers={"User-Agent": "PholarNatural/1.0"})
        response.raise_for_status()
        observation = response.json()["observations"][-1]
        rate = Rate(
            Decimal(str(observation["FXUSDCAD"]["v"])).quantize(RATE_PLACES),
            date.fromisoformat(observation["d"]),
        )
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError, InvalidOperation):
        raise FxUnavailable() from None
    if not _valid(rate):
        raise FxUnavailable()
    return rate


def _stored(db):
    from app.models.system import AdminSetting

    rows = {r.key: r.value for r in db.query(AdminSetting).filter(AdminSetting.key.in_(_KEYS))}
    try:
        return Rate(Decimal(rows["fx_usdcad_rate"]), date.fromisoformat(rows["fx_usdcad_date"]))
    except (KeyError, ValueError, InvalidOperation):
        return None


def _store(db, rate: Rate):
    """Persist the last good rate (flushed with the caller's transaction) as an outage fallback."""
    from app.models.system import AdminSetting

    values = {"fx_usdcad_rate": str(rate.cad_per_usd), "fx_usdcad_date": rate.published.isoformat()}
    for key, value in values.items():
        row = db.query(AdminSetting).filter_by(key=key).first()
        if row:
            row.value = value
        else:
            db.add(AdminSetting(key=key, value=value))
    db.flush()


def current_rate(db) -> Rate:
    """The rate to convert a new checkout with: fresh if possible, last good if recent enough."""
    now = datetime.now(timezone.utc)
    with _lock:
        cached, checked = _cache["rate"], _cache["checked"]
    if cached and checked and now - checked < REFRESH_AFTER and _valid(cached):
        return cached
    try:
        rate = fetch_rate()
    except FxUnavailable:
        fallback = cached if cached and _valid(cached) else _stored(db)
        if fallback and _valid(fallback):
            return fallback
        raise
    with _lock:
        _cache.update(rate=rate, checked=now)
    if _stored(db) != rate:
        _store(db, rate)
    return rate


def cad_to_usd_cents(cad_cents: int, rate: Rate | Decimal) -> int:
    """Convert integer CAD cents to integer USD cents, rounding half up to the nearest cent."""
    value = rate.cad_per_usd if isinstance(rate, Rate) else Decimal(rate)
    if not isinstance(cad_cents, int) or cad_cents <= 0 or value <= 0:
        raise ValueError("Conversion needs a positive integer amount and rate.")
    return max(1, int((Decimal(cad_cents) / value).quantize(Decimal("1"), rounding=ROUND_HALF_UP)))


def usd_to_cad_cents(usd_cents: int, rate: Decimal) -> int:
    """Convert provider USD cents back to CAD cents at the purchase's recorded rate."""
    return int((Decimal(usd_cents) * Decimal(rate)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def lock_charge(db, record, amount_cents: int):
    """Fix the provider charge for a purchase once, before its request payload is frozen.

    USD purchases charge their own amount. CAD purchases convert at today's official rate and
    record that rate on the purchase, so retries reuse exactly the same USD amount.
    """
    if record.charge_amount_cents is not None:
        return record.charge_currency, record.charge_amount_cents
    if record.currency == "USD":
        record.charge_currency, record.charge_amount_cents = "USD", amount_cents
        return "USD", amount_cents
    if record.currency != "CAD":
        raise HTTPException(409, "This purchase currency cannot be charged through the payment provider.")
    try:
        rate = current_rate(db)
    except FxUnavailable:
        # Fail closed and leave nothing behind: no pending purchase, no stock or slot reservation.
        db.rollback()
        raise HTTPException(
            503,
            "Currency conversion is temporarily unavailable, so checkout is paused. Nothing was charged. Please try again shortly.",
        ) from None
    record.charge_currency = "USD"
    record.charge_amount_cents = cad_to_usd_cents(amount_cents, rate)
    record.fx_rate = rate.cad_per_usd
    record.fx_rate_date = rate.published
    record.fx_source = rate.source
    return record.charge_currency, record.charge_amount_cents


def expected_charge(record, amount_cents: int):
    """What the provider must report for this purchase: the locked charge, or legacy same-currency."""
    if record.charge_amount_cents is not None:
        return record.charge_currency, record.charge_amount_cents
    return record.currency, amount_cents


def provider_to_record_cents(record, provider_cents: int) -> int:
    """Express a provider-side amount (e.g. a partial refund in USD) in the purchase currency."""
    if record.charge_currency and record.charge_currency != record.currency and record.fx_rate:
        return usd_to_cad_cents(provider_cents, record.fx_rate)
    return provider_cents
