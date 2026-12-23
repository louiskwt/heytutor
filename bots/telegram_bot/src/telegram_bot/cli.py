import argparse
import asyncio
from pathlib import Path

from heytutor_core.importer import import_profiles
from heytutor_core.seed import seed_development_cases
from telegram_bot.config import get_settings
from telegram_bot.runtime import Runtime, utcnow


async def _seed() -> None:
    settings = get_settings()
    runtime = Runtime(settings.database_url)
    await runtime.create_schema()
    async with runtime.session_factory() as session:
        created = await seed_development_cases(
            session, now=utcnow(), environment=settings.environment
        )
        await session.commit()
    await runtime.dispose()
    print(f"created {created}")


async def _import(path: Path) -> None:
    settings = get_settings()
    runtime = Runtime(settings.database_url)
    await runtime.create_schema()
    async with runtime.session_factory() as session:
        result = await import_profiles(session, path, now=utcnow())
        await session.commit()
    await runtime.dispose()
    username = settings.bot_username or "BOT"
    for token in result.tokens:
        print(f"https://t.me/{username}?start=claim_{token}")
    for error in result.errors:
        print(f"line {error.line}: {error.message}")
    print(f"created {result.created}, skipped {result.skipped}")


def seed_main() -> None:
    asyncio.run(_seed())


def import_main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("csv_path")
    args = parser.parse_args()
    asyncio.run(_import(Path(args.csv_path)))
