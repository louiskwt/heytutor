from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from heytutor_core.cases import CaseInput, SubjectInput, create_case
from heytutor_core.models import Case, User
from heytutor_core.users import register_user

NOW = datetime(2026, 12, 22, 12, 0, tzinfo=UTC)


async def make_user(
    session: AsyncSession,
    telegram_id: int,
    *,
    username: str | None = "user",
    now: datetime = NOW,
) -> User:
    return await register_user(session, telegram_id=telegram_id, username=username, now=now)


def student_input(**overrides: object) -> CaseInput:
    data = CaseInput(
        kind="student",
        gender="女",
        subjects=[SubjectInput("英文"), SubjectInput("數學", "英文卷")],
        fee_min=200,
        fee_max=240,
        modes=["上門 1 對 1"],
        areas=["觀塘"],
        detail_location="安泰邨",
        lessons_per_week=2,
        minutes_per_lesson=90,
        languages=["粵語"],
        grade="中四",
        start_within_days=7,
        no_video=True,
    )
    for key, value in overrides.items():
        setattr(data, key, value)
    return data


def tutor_input(**overrides: object) -> CaseInput:
    data = CaseInput(
        kind="tutor",
        gender="男",
        subjects=[SubjectInput("英文"), SubjectInput("數學", "英文卷")],
        fee_min=200,
        fee_max=240,
        modes=["私人小組補習班"],
        areas=["觀塘"],
        detail_location="APM",
        lessons_per_week=2,
        minutes_per_lesson=90,
        languages=["粵語", "普通話"],
        education="大學畢業生",
        teach_grade_min="中一",
        teach_grade_max="中六",
        start_within_days=7,
        free_trial=True,
    )
    for key, value in overrides.items():
        setattr(data, key, value)
    return data


async def make_student_case(session: AsyncSession, user: User, **overrides: object) -> Case:
    return await create_case(session, user, student_input(**overrides), NOW)


async def make_tutor_case(session: AsyncSession, user: User, **overrides: object) -> Case:
    return await create_case(session, user, tutor_input(**overrides), NOW)
