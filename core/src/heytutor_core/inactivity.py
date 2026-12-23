from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from heytutor_core.models import Case, CaseStatus, User


@dataclass(frozen=True)
class InactivityThresholds:
    inactive_days: int = 14
    miss_limit: int = 3
    grace_days: int = 3


def decide_case(
    user: User,
    case: Case,
    now: datetime,
    thresholds: InactivityThresholds,
) -> str:
    if case.status != CaseStatus.OPEN or user.last_active_at is None:
        return "keep"
    idle = now - user.last_active_at
    prompted = case.inactivity_prompted_at
    if prompted is not None:
        if user.last_active_at > prompted:
            return "keep"
        if now - prompted >= timedelta(days=thresholds.grace_days):
            return "hide"
        return "keep"
    if idle >= timedelta(days=thresholds.inactive_days):
        return "prompt"
    if user.consecutive_misses >= thresholds.miss_limit:
        return "prompt"
    return "keep"


async def cases_needing_attention(
    session: AsyncSession,
    now: datetime,
    thresholds: InactivityThresholds,
) -> list[tuple[User, Case, str]]:
    result = await session.scalars(select(Case).where(Case.status == CaseStatus.OPEN))
    decisions: list[tuple[User, Case, str]] = []
    for case in result:
        if case.owner_id is None:
            continue
        user = await session.get(User, case.owner_id)
        if user is None or user.is_banned:
            continue
        action = decide_case(user, case, now, thresholds)
        if action != "keep":
            decisions.append((user, case, action))
    return decisions
