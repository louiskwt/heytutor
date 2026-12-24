"""allow multiple modes and areas

Revision ID: c4a8e1f0b392
Revises: b7e4c91a2d08
Create Date: 2026-12-24 10:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "c4a8e1f0b392"
down_revision: str | None = "b7e4c91a2d08"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("cases") as batch:
        batch.alter_column(
            "mode",
            existing_type=sa.String(length=32),
            type_=sa.String(length=64),
            existing_nullable=False,
        )
        batch.alter_column(
            "area",
            existing_type=sa.String(length=32),
            type_=sa.String(length=256),
            existing_nullable=False,
        )


def downgrade() -> None:
    with op.batch_alter_table("cases") as batch:
        batch.alter_column(
            "mode",
            existing_type=sa.String(length=64),
            type_=sa.String(length=32),
            existing_nullable=False,
        )
        batch.alter_column(
            "area",
            existing_type=sa.String(length=256),
            type_=sa.String(length=32),
            existing_nullable=False,
        )
