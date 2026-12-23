"""contact whatsapp wechat

Revision ID: b7e4c91a2d08
Revises: c036c2bd8676
Create Date: 2026-12-23 11:30:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "b7e4c91a2d08"
down_revision: str | None = "c036c2bd8676"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.add_column(sa.Column("phone_is_whatsapp", sa.Boolean(), nullable=True))
        batch_op.add_column(sa.Column("wechat", sa.String(length=64), nullable=True))
    op.execute(
        sa.text(
            "UPDATE users SET phone = '+' || phone "
            "WHERE phone IS NOT NULL AND phone != '' AND phone NOT LIKE '+%'"
        )
    )


def downgrade() -> None:
    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.drop_column("wechat")
        batch_op.drop_column("phone_is_whatsapp")
