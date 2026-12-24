from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from heytutor_core.cases import CaseInput, SubjectInput, create_case
from heytutor_core.choices import AREAS, EDUCATIONS, GRADES, MODES, SUBJECTS
from heytutor_core.errors import DomainError
from heytutor_core.models import Case
from heytutor_core.users import register_user

SEED_BASE = 9_000_000_000


async def seed_development_cases(
    session: AsyncSession,
    *,
    now: datetime,
    environment: str,
) -> int:
    if environment == "production":
        raise DomainError("seed_forbidden")
    existing = await session.scalar(select(Case).where(Case.is_seed.is_(True)))
    if existing is not None:
        return 0
    created = 0
    for index in range(60):
        user = await register_user(
            session,
            telegram_id=SEED_BASE + index,
            username=f"seed_tutor_{index}",
            now=now,
        )
        await create_case(session, user, _tutor_seed(index), now, is_seed=True)
        created += 1
    for index in range(40):
        user = await register_user(
            session,
            telegram_id=SEED_BASE + 1000 + index,
            username=f"seed_student_{index}",
            now=now,
        )
        await create_case(session, user, _student_seed(index), now, is_seed=True)
        created += 1
    return created


def _tutor_seed(index: int) -> CaseInput:
    low = GRADES[index % 6]
    high = GRADES[6 + (index % 6)]
    return CaseInput(
        kind="tutor",
        gender="男" if index % 2 == 0 else "女",
        subjects=[SubjectInput(SUBJECTS[index % len(SUBJECTS)])],
        fee_min=180 + (index % 5) * 10,
        fee_max=220 + (index % 5) * 10,
        modes=[MODES[index % len(MODES)]],
        areas=[AREAS[index % len(AREAS)]],
        detail_location=f"測試地點{index}",
        lessons_per_week=1 + (index % 3),
        minutes_per_lesson=60 if index % 2 == 0 else 90,
        languages=["粵語"],
        education=EDUCATIONS[index % len(EDUCATIONS)],
        teach_grade_min=low,
        teach_grade_max=high,
        start_within_days=7,
        free_trial=index % 2 == 0,
    )


def _student_seed(index: int) -> CaseInput:
    return CaseInput(
        kind="student",
        gender="女" if index % 2 == 0 else "男",
        subjects=[SubjectInput(SUBJECTS[index % len(SUBJECTS)])],
        fee_min=180 + (index % 4) * 10,
        fee_max=220 + (index % 4) * 10,
        modes=[MODES[index % 2]],
        areas=[AREAS[index % len(AREAS)]],
        detail_location=f"測試屋苑{index}",
        lessons_per_week=2,
        minutes_per_lesson=90,
        languages=["粵語"],
        grade=GRADES[index % len(GRADES)],
        start_within_days=7,
        no_video=index % 2 == 0,
    )
