from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from heytutor_core import models as _models  # noqa: F401
from heytutor_core.db import Base, make_engine, make_session_factory


def utcnow() -> datetime:
    return datetime.now(UTC)


class Runtime:
    def __init__(self, database_url: str) -> None:
        self.engine: AsyncEngine = make_engine(database_url)
        self.session_factory: async_sessionmaker[AsyncSession] = make_session_factory(self.engine)

    async def create_schema(self) -> None:
        async with self.engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

    async def dispose(self) -> None:
        await self.engine.dispose()
