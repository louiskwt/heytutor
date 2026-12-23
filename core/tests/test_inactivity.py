from datetime import timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from helpers import NOW, make_student_case, make_user
from heytutor_core.cases import hide_case
from heytutor_core.inactivity import InactivityThresholds, decide_case
from heytutor_core.models import CaseStatus, HiddenReason


async def test_prompt_at_exactly_fourteen_days(session: AsyncSession) -> None:
    user = await make_user(session, 5001)
    case = await make_student_case(session, user)
    user.last_active_at = NOW
    assert decide_case(user, case, NOW + timedelta(days=14), InactivityThresholds()) == "prompt"
    just_before = NOW + timedelta(days=14) - timedelta(seconds=1)
    assert decide_case(user, case, just_before, InactivityThresholds()) == "keep"


async def test_activity_during_grace_keeps_case(session: AsyncSession) -> None:
    user = await make_user(session, 5002)
    case = await make_student_case(session, user)
    case.inactivity_prompted_at = NOW
    user.last_active_at = NOW + timedelta(days=2)
    assert decide_case(user, case, NOW + timedelta(days=3), InactivityThresholds()) == "keep"


async def test_hide_after_grace_without_activity(session: AsyncSession) -> None:
    user = await make_user(session, 5003)
    case = await make_student_case(session, user)
    case.inactivity_prompted_at = NOW
    user.last_active_at = NOW - timedelta(days=20)
    assert decide_case(user, case, NOW + timedelta(days=3), InactivityThresholds()) == "hide"


async def test_three_misses_prompt(session: AsyncSession) -> None:
    user = await make_user(session, 5004)
    case = await make_student_case(session, user)
    user.last_active_at = NOW
    user.consecutive_misses = 3
    assert decide_case(user, case, NOW + timedelta(days=1), InactivityThresholds()) == "prompt"
    user.consecutive_misses = 0
    assert decide_case(user, case, NOW + timedelta(days=1), InactivityThresholds()) == "keep"


async def test_hidden_case_is_kept(session: AsyncSession) -> None:
    user = await make_user(session, 5005)
    case = await make_student_case(session, user)
    await hide_case(session, case, reason=HiddenReason.OWNER, now=NOW, actor=user)
    user.last_active_at = NOW - timedelta(days=30)
    assert case.status == CaseStatus.HIDDEN
    assert decide_case(user, case, NOW, InactivityThresholds()) == "keep"
