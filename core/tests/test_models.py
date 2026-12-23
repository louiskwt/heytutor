from datetime import UTC, datetime

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from heytutor_core.models import Application, Case, CaseSubject, Match, User

NOW = datetime(2026, 12, 22, 12, 0, tzinfo=UTC)


async def _user(session: AsyncSession, telegram_id: int) -> User:
    user = User(telegram_id=telegram_id, username=f"u{telegram_id}", created_at=NOW)
    session.add(user)
    await session.flush()
    return user


def _student(owner_id: int, **overrides: object) -> Case:
    values: dict[str, object] = {
        "owner_id": owner_id,
        "kind": "student",
        "gender": "女",
        "grade": "中四",
        "fee_min": 200,
        "fee_max": 240,
        "mode": "上門 1 對 1",
        "area": "觀塘",
        "detail_location": "安泰邨",
        "lessons_per_week": 2,
        "minutes_per_lesson": 90,
        "languages": "粵語",
        "status": "open",
        "created_at": NOW,
        "updated_at": NOW,
    }
    values.update(overrides)
    return Case(**values)


def _tutor(owner_id: int, **overrides: object) -> Case:
    values: dict[str, object] = {
        "owner_id": owner_id,
        "kind": "tutor",
        "gender": "男",
        "education": "大學畢業生",
        "teach_grade_min": "中一",
        "teach_grade_max": "中六",
        "fee_min": 200,
        "fee_max": 240,
        "mode": "私人小組補習班",
        "area": "觀塘",
        "detail_location": "APM",
        "lessons_per_week": 2,
        "minutes_per_lesson": 90,
        "languages": "粵語,普通話",
        "status": "open",
        "created_at": NOW,
        "updated_at": NOW,
    }
    values.update(overrides)
    return Case(**values)


async def test_duplicate_telegram_id_is_rejected(session: AsyncSession) -> None:
    await _user(session, 42)
    session.add(User(telegram_id=42, created_at=NOW))
    with pytest.raises(IntegrityError):
        await session.flush()


async def test_telegram_id_above_32_bits_is_stored(session: AsyncSession) -> None:
    user = await _user(session, 5_000_000_000)
    await session.refresh(user)
    assert user.telegram_id == 5_000_000_000


async def test_student_case_with_education_is_rejected(session: AsyncSession) -> None:
    user = await _user(session, 1)
    session.add(_student(user.id, education="大學畢業生"))
    with pytest.raises(IntegrityError):
        await session.flush()


async def test_tutor_case_with_grade_is_rejected(session: AsyncSession) -> None:
    user = await _user(session, 2)
    session.add(_tutor(user.id, grade="中四"))
    with pytest.raises(IntegrityError):
        await session.flush()


async def test_minimum_fee_above_maximum_is_rejected(session: AsyncSession) -> None:
    user = await _user(session, 3)
    session.add(_student(user.id, fee_min=300, fee_max=200))
    with pytest.raises(IntegrityError):
        await session.flush()


async def test_second_open_tutor_case_is_rejected(session: AsyncSession) -> None:
    user = await _user(session, 4)
    session.add(_tutor(user.id))
    await session.flush()
    session.add(_tutor(user.id, detail_location="又一城"))
    with pytest.raises(IntegrityError):
        await session.flush()


async def test_student_can_have_several_open_cases(session: AsyncSession) -> None:
    user = await _user(session, 5)
    session.add(_student(user.id))
    session.add(_student(user.id, grade="中五"))
    await session.flush()


async def test_second_pending_application_for_same_pair_is_rejected(
    session: AsyncSession,
) -> None:
    student = await _user(session, 6)
    tutor = await _user(session, 7)
    student_case = _student(student.id)
    tutor_case = _tutor(tutor.id)
    session.add_all([student_case, tutor_case])
    await session.flush()
    session.add(
        Application(
            applicant_case_id=tutor_case.id,
            target_case_id=student_case.id,
            applicant_user_id=tutor.id,
            recipient_user_id=student.id,
            student_case_id=student_case.id,
            tutor_user_id=tutor.id,
            status="pending",
            created_at=NOW,
            expires_at=NOW,
        )
    )
    await session.flush()
    session.add(
        Application(
            applicant_case_id=tutor_case.id,
            target_case_id=student_case.id,
            applicant_user_id=tutor.id,
            recipient_user_id=student.id,
            student_case_id=student_case.id,
            tutor_user_id=tutor.id,
            status="pending",
            created_at=NOW,
            expires_at=NOW,
        )
    )
    with pytest.raises(IntegrityError):
        await session.flush()


async def test_second_match_for_one_application_is_rejected(session: AsyncSession) -> None:
    student = await _user(session, 8)
    tutor = await _user(session, 9)
    student_case = _student(student.id)
    tutor_case = _tutor(tutor.id)
    session.add_all([student_case, tutor_case])
    await session.flush()
    application = Application(
        applicant_case_id=tutor_case.id,
        target_case_id=student_case.id,
        applicant_user_id=tutor.id,
        recipient_user_id=student.id,
        student_case_id=student_case.id,
        tutor_user_id=tutor.id,
        status="accepted",
        created_at=NOW,
        expires_at=NOW,
    )
    session.add(application)
    await session.flush()
    session.add(
        Match(
            application_id=application.id,
            student_case_id=student_case.id,
            tutor_case_id=tutor_case.id,
            student_user_id=student.id,
            tutor_user_id=tutor.id,
            created_at=NOW,
        )
    )
    await session.flush()
    session.add(
        Match(
            application_id=application.id,
            student_case_id=student_case.id,
            tutor_case_id=tutor_case.id,
            student_user_id=student.id,
            tutor_user_id=tutor.id,
            created_at=NOW,
        )
    )
    with pytest.raises(IntegrityError):
        await session.flush()


async def test_case_subject_requires_existing_case(session: AsyncSession) -> None:
    session.add(CaseSubject(case_id=999, subject="英文", position=0))
    with pytest.raises(IntegrityError):
        await session.flush()
