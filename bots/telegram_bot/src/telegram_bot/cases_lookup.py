from sqlalchemy.ext.asyncio import AsyncSession

from kasefy_core.cases import get_case
from kasefy_core.models import Case


async def load_case(session: AsyncSession, case_id: int) -> Case | None:
    return await get_case(session, case_id)
