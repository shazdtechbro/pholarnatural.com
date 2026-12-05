"""CAD catalogue charged in USD through Bachs at a recorded Bank of Canada rate."""
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import UUID, uuid4

import pytest

from app.core.config import settings
from app.models.booking import BookingBalancePayment
from app.models.notification import EmailDelivery
from app.models.order import Order
from app.models.payment import PaymentEvent
from app.services import fx
from app.services import booking_balance as balance
from app.services.bachs_events import process_one
from app.services.bachs_gateway import BachsGateway
from tests.api.test_bachs_payments import db_session, bachs, success, signed  # noqa: F401
from tests.api.test_booking_balances import deposited, release
from tests.api.test_journeys_security import catalogue, payload, book_payload, admin  # noqa: F401

RATE = Decimal("1.400000")


def today():
    return datetime.now(timezone.utc).date()


@pytest.fixture(autouse=True)
def clean_rate_cache():
    fx._cache.update(rate=None, checked=None)
    yield
    fx._cache.update(rate=None, checked=None)


@pytest.fixture
def cad(monkeypatch, bachs):
    monkeypatch.setattr(settings, "PRICING_CURRENCY", "CAD")
    calls = []

    def fetch():
        calls.append(1)
        return fx.Rate(RATE, today())

    monkeypatch.setattr(fx, "fetch_rate", fetch)
    return bachs, calls


def unavailable():
    raise fx.FxUnavailable()


@pytest.mark.parametrize("cad_cents,rate,usd_cents", [
    (5499, "1.4213", 3869),   # 38.6899... rounds up
    (2500, "1.4000", 1786),   # 17.857... rounds up
    (2000, "1.25", 1600),     # exact
    (1, "2.4", 1),            # never below one cent
    (7, "1.4", 5),            # 5.0 exactly
])
def test_conversion_is_integer_cents_rounded_half_up(cad_cents, rate, usd_cents):
    assert fx.cad_to_usd_cents(cad_cents, Decimal(rate)) == usd_cents


def test_conversion_rejects_bad_inputs_and_refunds_convert_back_at_recorded_rate():
    for bad in (0, -5, 1.5):
        with pytest.raises(ValueError):
            fx.cad_to_usd_cents(bad, RATE)
    assert fx.usd_to_cad_cents(1786, RATE) == 2500


def test_rate_sanity_and_staleness_bounds(monkeypatch):
    monkeypatch.setattr(settings, "FX_MAX_RATE_AGE_DAYS", 4)
    assert fx._valid(fx.Rate(RATE, today()))
    assert fx._valid(fx.Rate(RATE, today() - timedelta(days=4)))  # long weekend
    assert not fx._valid(fx.Rate(RATE, today() - timedelta(days=5)))
    assert not fx._valid(fx.Rate(Decimal("0.5"), today()))
    assert not fx._valid(fx.Rate(Decimal("3.0"), today()))


def test_cad_order_charges_locked_usd_and_retries_reuse_it(client, db_session, catalogue, cad):
    _, variant, _ = catalogue
    (requests, records), calls = cad
    headers = {"Idempotency-Key": str(uuid4())}
    first = client.post("/api/v1/orders/", json=payload(variant), headers=headers)
    assert first.status_code == 201, first.text
    order = db_session.get(Order, UUID(first.json()["order_id"]))
    usd = fx.cad_to_usd_cents(order.total_cents, RATE)
    assert order.currency == "CAD" and order.charge_currency == "USD" and order.charge_amount_cents == usd
    assert order.fx_rate == RATE and order.fx_rate_date == today() and order.fx_source == "Bank of Canada"
    body = requests[0][2]
    assert body["pricing"] == {"currency": "USD", "amount": f"{usd / 100:.2f}"}
    assert first.json()["charge_amount_cents"] == usd and first.json()["fx_rate"] == "1.400000"
    # A later rate never changes a purchase that already has a frozen request.
    monkeypatch_rate = fx.Rate(Decimal("1.300000"), today())
    fx._cache.update(rate=monkeypatch_rate, checked=datetime.now(timezone.utc))
    second = client.post("/api/v1/orders/", json=payload(variant), headers=headers)
    # Same purchase and checkout; only the freshly signed confirmation token may differ.
    assert {k: v for k, v in second.json().items() if k != 'confirmation_token'} == {k: v for k, v in first.json().items() if k != 'confirmation_token'}
    assert len(requests) == 1
    db_session.refresh(order)
    assert order.charge_amount_cents == usd

    event = success(order, records)
    signed(client, event)
    assert process_one(db_session, BachsGateway())
    db_session.refresh(order)
    assert order.status == "paid"
    receipt = db_session.query(EmailDelivery).filter(EmailDelivery.event_key == f"order:{order.id}:paid", EmailDelivery.recipient == order.customer_email).one()
    assert f"USD ${usd / 100:,.2f}" in receipt.html and "1.4" in receipt.html and "Bank of Canada" in receipt.html
    token = first.json()["confirmation_token"]
    view = client.get(f"/api/v1/orders/{order.id}", headers={"X-Confirmation-Token": token}).json()
    assert view["currency"] == "CAD" and view["charge_currency"] == "USD" and view["charge_amount_cents"] == usd


@pytest.mark.parametrize("fault", ["cad-amount", "cad-currency"])
def test_provider_reporting_the_cad_figure_never_fulfils(client, db_session, catalogue, cad, fault):
    _, variant, _ = catalogue
    (_, records), _ = cad
    order = db_session.get(Order, UUID(client.post("/api/v1/orders/", json=payload(variant)).json()["order_id"]))
    event = success(order, records)
    checkout = records[order.payment_checkout_id]
    if fault == "cad-amount":
        checkout["amount"] = f"{order.total_cents / 100:.2f}"
    else:
        checkout["currency"] = "CAD"
    signed(client, event)
    process_one(db_session, BachsGateway())
    db_session.refresh(order)
    assert order.status == "pending"
    assert db_session.query(PaymentEvent).one().status == "queued"


def test_no_rate_means_no_checkout_and_no_partial_order(client, db_session, catalogue, cad, monkeypatch):
    _, variant, _ = catalogue
    (requests, _), _ = cad
    monkeypatch.setattr(fx, "fetch_rate", unavailable)
    response = client.post("/api/v1/orders/", json=payload(variant), headers={"Idempotency-Key": str(uuid4())})
    assert response.status_code == 503
    assert "Nothing was charged" in response.json()["detail"]
    assert requests == [] and db_session.query(Order).count() == 0
    db_session.refresh(variant)
    assert variant.stock_count == 2


def test_stale_stored_rate_is_refused_but_recent_one_is_a_fallback(client, db_session, catalogue, cad, monkeypatch):
    from app.models.system import AdminSetting

    _, variant, _ = catalogue
    monkeypatch.setattr(fx, "fetch_rate", unavailable)
    db_session.add_all([AdminSetting(key="fx_usdcad_rate", value="1.350000"),
                        AdminSetting(key="fx_usdcad_date", value=(today() - timedelta(days=30)).isoformat())])
    db_session.commit()
    assert client.post("/api/v1/orders/", json=payload(variant)).status_code == 503
    db_session.query(AdminSetting).filter_by(key="fx_usdcad_date").one().value = (today() - timedelta(days=1)).isoformat()
    db_session.commit()
    response = client.post("/api/v1/orders/", json=payload(variant))
    assert response.status_code == 201, response.text
    order = db_session.get(Order, UUID(response.json()["order_id"]))
    assert order.fx_rate == Decimal("1.350000") and order.charge_amount_cents == fx.cad_to_usd_cents(order.total_cents, Decimal("1.35"))


def test_payment_info_discloses_charge_currency_and_rate(client, db_session, cad, monkeypatch):
    from app.models.system import AdminSetting

    info = client.get("/api/v1/payments/info").json()
    assert info["currency"] == "CAD" and info["charge_currency"] == "USD"
    assert info["fx"] == {"base": "CAD", "quote": "USD", "cad_per_usd": "1.400000", "date": today().isoformat(), "source": "Bank of Canada"}
    # The feed going down falls back to the last good rate that was saved...
    fx._cache.update(rate=None, checked=None)
    monkeypatch.setattr(fx, "fetch_rate", unavailable)
    assert client.get("/api/v1/payments/info").json()["fx"]["cad_per_usd"] == "1.400000"
    # ...and with no usable rate at all, the site is told instead of being shown a guess.
    fx._cache.update(rate=None, checked=None)
    db_session.query(AdminSetting).filter(AdminSetting.key.in_(["fx_usdcad_rate", "fx_usdcad_date"])).delete()
    db_session.commit()
    info = client.get("/api/v1/payments/info").json()
    assert info["fx_unavailable"] is True and info["fx"] is None


def test_usd_catalogue_is_unchanged(client, db_session, catalogue, bachs):
    _, variant, _ = catalogue
    requests, _ = bachs
    order = db_session.get(Order, UUID(client.post("/api/v1/orders/", json=payload(variant)).json()["order_id"]))
    assert order.currency == "USD" and order.charge_currency == "USD" and order.fx_rate is None
    assert requests[0][2]["pricing"]["amount"] == f"{order.total_cents / 100:.2f}"


def test_cad_booking_deposit_and_balance_are_charged_in_usd(client, db_session, catalogue, cad, admin):
    _, _, service = catalogue
    (requests, records), _ = cad
    booking, token = deposited(client, db_session, service, records, price=10000)
    assert booking.status == "confirmed" and booking.currency == "CAD"
    assert booking.charge_amount_cents == fx.cad_to_usd_cents(1000, RATE) == 714
    assert release(client, booking).status_code == 200
    response = client.post(f"/api/v1/bookings/{booking.id}/balance-checkout", headers=token)
    assert response.status_code == 200, response.text
    attempt = db_session.query(BookingBalancePayment).one()
    assert attempt.currency == "CAD" and attempt.amount_cents == 9000
    assert attempt.charge_amount_cents == 6429 and attempt.payment_request_payload["pricing"]["amount"] == "64.29"
    signed(client, success(attempt, records))
    process_one(db_session, BachsGateway())
    db_session.refresh(booking)
    assert balance.summary(booking)["balance_status"] == "paid"
    paid = db_session.query(EmailDelivery).filter(EmailDelivery.event_key == f"booking:{booking.id}:balance_paid", EmailDelivery.recipient == booking.customer_email).one()
    assert "USD $64.29" in paid.html
