"""Record the provider charge and exchange rate for CAD purchases charged in USD."""

from alembic import op
import sqlalchemy as sa

revision = "a7c9e1f3b5d7"
down_revision = "f2a4c6e8b0d2"
branch_labels = None
depends_on = None

TABLES = ("orders", "bookings", "booking_balance_payments")


def upgrade():
    for table in TABLES:
        op.add_column(table, sa.Column("charge_currency", sa.String(3)))
        op.add_column(table, sa.Column("charge_amount_cents", sa.Integer()))
        op.add_column(table, sa.Column("fx_rate", sa.Numeric(12, 6)))
        op.add_column(table, sa.Column("fx_rate_date", sa.Date()))
        op.add_column(table, sa.Column("fx_source", sa.String(40)))
        op.create_check_constraint(
            f"{table}_charge_amount_positive", table,
            "charge_amount_cents IS NULL OR charge_amount_cents > 0",
        )


def downgrade():
    for table in TABLES:
        op.drop_constraint(f"{table}_charge_amount_positive", table, type_="check")
        for column in ("fx_source", "fx_rate_date", "fx_rate", "charge_amount_cents", "charge_currency"):
            op.drop_column(table, column)
