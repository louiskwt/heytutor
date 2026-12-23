from sqlalchemy.ext.asyncio import AsyncSession

from heytutor_core.cases import get_case
from heytutor_core.models import Case


async def load_case(session: AsyncSession, case_id: int) -> Case | None:
    return await get_case(session, case_id)
