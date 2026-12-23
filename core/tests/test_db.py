from datetime import UTC, datetime, timedelta, timezone
from pathlib import Path

import pytest
from sqlalchemy import Column, ForeignKeyConstraint, Integer, MetaData, Table, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from heytutor_core.db import UTCDateTime, make_engine


async def test_sqlite_foreign_keys_are_enforced(tmp_path: Path) -> None:
    engine = make_engine(f"sqlite+aiosqlite:///{tmp_path / 'fk.db'}")
    metadata = MetaData()
    parent = Table("parent", metadata, Column("id", Integer, primary_key=True))
    child = Table(
        "child",
        metadata,
        Column("id", Integer, primary_key=True),
        Column("parent_id", Integer, nullable=False),
    )
    # SQLite needs an explicit foreign key for the pragma to matter.
    child.append_constraint(ForeignKeyConstraint(["parent_id"], ["parent.id"]))
    async with engine.begin() as connection:
        await connection.run_sync(metadata.create_all)
        enabled = await connection.scalar(text("PRAGMA foreign_keys"))
        assert enabled == 1
        await connection.execute(parent.insert().values(id=1))
        with pytest.raises(IntegrityError):
            await connection.execute(child.insert().values(id=1, parent_id=99))
    await engine.dispose()


async def test_naive_datetime_is_rejected(session: AsyncSession) -> None:
    column_type = UTCDateTime()
    with pytest.raises(ValueError, match="naive"):
        column_type.process_bind_param(datetime(2026, 1, 1, 12, 0, 0), None)  # noqa: DTZ001


async def test_aware_datetime_round_trips_as_utc(session: AsyncSession) -> None:
    column_type = UTCDateTime()
    hong_kong = timezone(timedelta(hours=8))
    original = datetime(2026, 6, 1, 20, 0, tzinfo=hong_kong)
    stored = column_type.process_bind_param(original, None)
    restored = column_type.process_result_value(stored, None)
    assert restored == datetime(2026, 6, 1, 12, 0, tzinfo=UTC)
    assert restored is not None
    assert restored.tzinfo == UTC


async def test_session_can_select(session: AsyncSession) -> None:
    value = await session.scalar(select(text("1")))
    assert value == 1
