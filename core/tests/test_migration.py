import os
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect

from heytutor_core import models as _models  # noqa: F401
from heytutor_core.db import Base

CORE_DIR = Path(__file__).resolve().parents[1]


def test_initial_migration_matches_models(tmp_path: Path) -> None:
    sync_url = os.environ.get("TEST_SYNC_DATABASE_URL")
    database = tmp_path / "migrated.db"
    url = sync_url or f"sqlite:///{database}"
    config = Config(str(CORE_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(CORE_DIR / "migrations"))
    config.set_main_option("sqlalchemy.url", url)
    if url.startswith("postgresql"):
        import asyncpg

        async def _reset() -> None:
            connection = await asyncpg.connect(
                url.replace("postgresql+asyncpg://", "postgresql://")
            )
            await connection.execute("drop schema public cascade")
            await connection.execute("create schema public")
            await connection.close()

        import asyncio

        asyncio.run(_reset())
    command.upgrade(config, "head")

    if url.startswith("postgresql"):
        import asyncpg

        async def _inspect() -> None:
            connection = await asyncpg.connect(
                url.replace("postgresql+asyncpg://", "postgresql://")
            )
            rows = await connection.fetch(
                "select table_name from information_schema.tables where table_schema = 'public'"
            )
            migrated = {row["table_name"] for row in rows} - {"alembic_version"}
            assert migrated == set(Base.metadata.tables)
            for table_name, table in Base.metadata.tables.items():
                columns = await connection.fetch(
                    "select column_name from information_schema.columns where table_name = $1",
                    table_name,
                )
                assert {column["column_name"] for column in columns} == set(table.columns.keys())
            await connection.close()

        import asyncio

        asyncio.run(_inspect())
        return

    engine = create_engine(url)
    inspector = inspect(engine)
    migrated = set(inspector.get_table_names()) - {"alembic_version"}
    assert migrated == set(Base.metadata.tables)
    for table_name, table in Base.metadata.tables.items():
        migrated_columns = {column["name"] for column in inspector.get_columns(table_name)}
        assert migrated_columns == set(table.columns.keys())
    engine.dispose()


def test_contact_migration_adds_plus_to_existing_phones(tmp_path: Path) -> None:
    sync_url = os.environ.get("TEST_SYNC_DATABASE_URL")
    database = tmp_path / "phones.db"
    url = sync_url or f"sqlite:///{database}"
    config = Config(str(CORE_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(CORE_DIR / "migrations"))
    config.set_main_option("sqlalchemy.url", url)
    if url.startswith("postgresql"):
        import asyncio

        import asyncpg

        pg_url = url.replace("postgresql+asyncpg://", "postgresql://")

        async def _reset() -> None:
            connection = await asyncpg.connect(pg_url)
            await connection.execute("drop schema public cascade")
            await connection.execute("create schema public")
            await connection.close()

        async def _insert() -> None:
            connection = await asyncpg.connect(pg_url)
            await connection.execute(
                "INSERT INTO users "
                "(telegram_id, username, phone, is_banned, consecutive_misses, created_at) "
                "VALUES (1, 'karl', '14642889016', false, 0, '2026-12-22T12:00:00+00:00')"
            )
            await connection.execute(
                "INSERT INTO users "
                "(telegram_id, username, phone, is_banned, consecutive_misses, created_at) "
                "VALUES (2, 'lam', '+85291234567', false, 0, '2026-12-22T12:00:00+00:00')"
            )
            await connection.close()

        async def _check() -> None:
            connection = await asyncpg.connect(pg_url)
            rows = await connection.fetch(
                "SELECT telegram_id, phone, phone_is_whatsapp, wechat FROM users "
                "ORDER BY telegram_id"
            )
            await connection.close()
            assert rows[0]["phone"] == "+14642889016"
            assert rows[1]["phone"] == "+85291234567"
            assert rows[0]["phone_is_whatsapp"] is None
            assert rows[0]["wechat"] is None

        asyncio.run(_reset())
        command.upgrade(config, "c036c2bd8676")
        asyncio.run(_insert())
        command.upgrade(config, "head")
        asyncio.run(_check())
        return

    command.upgrade(config, "c036c2bd8676")
    engine = create_engine(url)
    with engine.begin() as connection:
        connection.exec_driver_sql(
            "INSERT INTO users "
            "(telegram_id, username, phone, is_banned, consecutive_misses, created_at) "
            "VALUES (1, 'karl', '14642889016', 0, 0, '2026-12-22T12:00:00+00:00')"
        )
        connection.exec_driver_sql(
            "INSERT INTO users "
            "(telegram_id, username, phone, is_banned, consecutive_misses, created_at) "
            "VALUES (2, 'lam', '+85291234567', 0, 0, '2026-12-22T12:00:00+00:00')"
        )
    engine.dispose()
    command.upgrade(config, "head")
    engine = create_engine(url)
    with engine.begin() as connection:
        rows = connection.exec_driver_sql(
            "SELECT telegram_id, phone, phone_is_whatsapp, wechat FROM users ORDER BY telegram_id"
        ).fetchall()
    engine.dispose()
    assert rows[0][1] == "+14642889016"
    assert rows[1][1] == "+85291234567"
    assert rows[0][2] is None
    assert rows[0][3] is None
