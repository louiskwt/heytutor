from pathlib import Path

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from helpers import NOW, make_user
from heytutor_core.errors import DomainError
from heytutor_core.importer import claim_profile, import_profiles
from heytutor_core.seed import seed_development_cases

SAMPLE = """source_key,kind,gender,grade,education,teach_grade_min,teach_grade_max,subjects,fee_min,fee_max,mode,area,detail_location,lessons_per_week,minutes_per_lesson,start_within_days,languages,no_video,free_trial,remarks
t1,tutor,男,,大學畢業生,中一,中六,英文|數學(英文卷),200,240,私人小組補習班,觀塘,APM,2,90,7,"粵語,普通話",,是,
s1,student,女,中四,,,,英文,200,240,上門 1 對 1,觀塘,安泰邨,2,90,7,粵語,是,,
bad,student,女,中四,,,,英文,0,240,上門 1 對 1,觀塘,安泰邨,2,90,7,粵語,是,,
t1,tutor,男,,大學畢業生,中一,中六,英文,200,240,視像,觀塘,APM,2,90,7,粵語,,是,
"""


async def test_seed_creates_one_hundred_cases_once(session: AsyncSession) -> None:
    created = await seed_development_cases(session, now=NOW, environment="development")
    again = await seed_development_cases(session, now=NOW, environment="development")
    assert created == 100
    assert again == 0


async def test_seed_refuses_production(session: AsyncSession) -> None:
    with pytest.raises(DomainError, match="seed_forbidden"):
        await seed_development_cases(session, now=NOW, environment="production")


async def test_import_reports_bad_and_duplicate_rows(session: AsyncSession, tmp_path: Path) -> None:
    path = tmp_path / "profiles.csv"
    path.write_text(SAMPLE, encoding="utf-8")
    result = await import_profiles(session, path, now=NOW)
    assert result.created == 2
    assert {error.line for error in result.errors} == {4, 5}
    again = await import_profiles(session, path, now=NOW)
    assert again.created == 0
    assert again.skipped == 2


async def test_claim_link_can_be_used_once(session: AsyncSession, tmp_path: Path) -> None:
    path = tmp_path / "profiles.csv"
    path.write_text(SAMPLE, encoding="utf-8")
    result = await import_profiles(session, path, now=NOW)
    user = await make_user(session, 6001)
    case = await claim_profile(session, token=result.tokens[0], user_id=user.id, now=NOW)
    assert case.owner_id == user.id
    with pytest.raises(DomainError, match="claim_unavailable"):
        await claim_profile(session, token=result.tokens[0], user_id=user.id, now=NOW)
