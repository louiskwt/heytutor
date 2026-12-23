from datetime import timedelta

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from helpers import NOW, make_student_case, make_tutor_case, make_user
from heytutor_core.applications import (
    accept_application,
    apply_to_case,
    decline_application,
    expire_due_applications,
    withdraw_application,
)
from heytutor_core.cases import close_case, get_case, hide_case
from heytutor_core.errors import DomainError
from heytutor_core.models import ApplicationStatus, CaseStatus, HiddenReason
from heytutor_core.users import grant_premium


async def _pair(session: AsyncSession):
    student = await make_user(session, 3001, username="student")
    tutor = await make_user(session, 3002, username="tutor")
    student_case = await make_student_case(session, student)
    tutor_case = await make_tutor_case(session, tutor)
    return student, tutor, student_case, tutor_case


async def test_cannot_apply_to_own_case(session: AsyncSession) -> None:
    student = await make_user(session, 3010)
    first = await make_student_case(session, student)
    second = await make_student_case(session, student, grade="中五")
    with pytest.raises(DomainError, match="own_case"):
        await apply_to_case(
            session,
            applicant=student,
            applicant_case=first,
            target_case=second,
            now=NOW,
        )


async def test_same_kind_is_rejected(session: AsyncSession) -> None:
    one = await make_user(session, 3011)
    two = await make_user(session, 3012)
    left = await make_student_case(session, one)
    right = await make_student_case(session, two)
    with pytest.raises(DomainError, match="same_kind"):
        await apply_to_case(session, applicant=one, applicant_case=left, target_case=right, now=NOW)


async def test_closed_or_hidden_case_cannot_receive_application(session: AsyncSession) -> None:
    student, tutor, student_case, tutor_case = await _pair(session)
    await hide_case(session, student_case, reason=HiddenReason.OWNER, now=NOW, actor=student)
    with pytest.raises(DomainError, match="case_unavailable"):
        await apply_to_case(
            session,
            applicant=tutor,
            applicant_case=tutor_case,
            target_case=student_case,
            now=NOW,
        )


async def test_reapply_before_and_at_twelve_hours(session: AsyncSession) -> None:
    _student, tutor, student_case, tutor_case = await _pair(session)
    first = await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    await withdraw_application(
        session, application=first.application, actor=tutor, now=NOW + timedelta(hours=1)
    )
    with pytest.raises(DomainError, match="cooldown"):
        await apply_to_case(
            session,
            applicant=tutor,
            applicant_case=tutor_case,
            target_case=student_case,
            now=NOW + timedelta(hours=12) - timedelta(seconds=1),
        )
    second = await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW + timedelta(hours=12),
    )
    assert second.application.id != first.application.id


async def test_declined_application_cannot_be_retried_from_new_tutor_case(
    session: AsyncSession,
) -> None:
    student, tutor, student_case, tutor_case = await _pair(session)
    result = await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    await decline_application(session, application=result.application, actor=student, now=NOW)
    await close_case(session, tutor, tutor_case, NOW)
    new_tutor_case = await make_tutor_case(session, tutor, detail_location="又一城")
    with pytest.raises(DomainError, match="declined_before"):
        await apply_to_case(
            session,
            applicant=tutor,
            applicant_case=new_tutor_case,
            target_case=student_case,
            now=NOW + timedelta(days=2),
        )


async def test_decliner_can_apply_back(session: AsyncSession) -> None:
    student, tutor, student_case, tutor_case = await _pair(session)
    result = await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    await decline_application(session, application=result.application, actor=student, now=NOW)
    back = await apply_to_case(
        session,
        applicant=student,
        applicant_case=student_case,
        target_case=tutor_case,
        now=NOW + timedelta(minutes=1),
    )
    assert back.application.applicant_user_id == student.id


async def test_reverse_pending_application_is_returned(session: AsyncSession) -> None:
    student, tutor, student_case, tutor_case = await _pair(session)
    first = await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    reverse = await apply_to_case(
        session,
        applicant=student,
        applicant_case=student_case,
        target_case=tutor_case,
        now=NOW + timedelta(minutes=5),
    )
    assert reverse.reverse is not None
    assert reverse.application.id == first.application.id


async def test_wrong_user_cannot_accept(session: AsyncSession) -> None:
    student, tutor, student_case, tutor_case = await _pair(session)
    result = await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    with pytest.raises(DomainError, match="wrong_user"):
        await accept_application(session, application=result.application, actor=tutor, now=NOW)
    assert student.id != tutor.id


async def test_accept_after_withdraw_fails(session: AsyncSession) -> None:
    student, tutor, student_case, tutor_case = await _pair(session)
    result = await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    await withdraw_application(session, application=result.application, actor=tutor, now=NOW)
    with pytest.raises(DomainError, match="not_acceptable"):
        await accept_application(session, application=result.application, actor=student, now=NOW)


async def test_accept_one_second_before_deadline(session: AsyncSession) -> None:
    student, _tutor, student_case, tutor_case = await _pair(session)
    result = await apply_to_case(
        session,
        applicant=_tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    match = await accept_application(
        session,
        application=result.application,
        actor=student,
        now=NOW + timedelta(hours=12) - timedelta(seconds=1),
    )
    assert match.student_case_id == student_case.id
    refreshed = await get_case(session, student_case.id)
    assert refreshed is not None
    assert refreshed.status == CaseStatus.MATCHED


async def test_free_user_cannot_accept_at_or_after_deadline(session: AsyncSession) -> None:
    student, tutor, student_case, tutor_case = await _pair(session)
    result = await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    with pytest.raises(DomainError, match="premium_required"):
        await accept_application(
            session,
            application=result.application,
            actor=student,
            now=NOW + timedelta(hours=12),
        )
    with pytest.raises(DomainError, match="premium_required"):
        await accept_application(
            session,
            application=result.application,
            actor=student,
            now=NOW + timedelta(hours=12, seconds=1),
        )


async def test_premium_can_accept_missed_application(session: AsyncSession) -> None:
    student, tutor, student_case, tutor_case = await _pair(session)
    await grant_premium(session, student, days=7, now=NOW)
    result = await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    match = await accept_application(
        session,
        application=result.application,
        actor=student,
        now=NOW + timedelta(hours=13),
    )
    assert match.application_id == result.application.id


async def test_upgrade_after_miss_unlocks_accept(session: AsyncSession) -> None:
    student, tutor, student_case, tutor_case = await _pair(session)
    result = await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    later = NOW + timedelta(hours=13)
    with pytest.raises(DomainError, match="premium_required"):
        await accept_application(session, application=result.application, actor=student, now=later)
    await grant_premium(session, student, days=3, now=later)
    match = await accept_application(
        session, application=result.application, actor=student, now=later
    )
    assert match.id


async def test_lapsed_premium_cannot_accept_missed(session: AsyncSession) -> None:
    student, tutor, student_case, tutor_case = await _pair(session)
    await grant_premium(session, student, days=1, now=NOW)
    result = await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    with pytest.raises(DomainError, match="premium_required"):
        await accept_application(
            session,
            application=result.application,
            actor=student,
            now=NOW + timedelta(days=1),
        )


async def test_missed_application_cannot_accept_matched_case(session: AsyncSession) -> None:
    student, tutor, student_case, tutor_case = await _pair(session)
    other = await make_user(session, 3099, username="other")
    other_case = await make_tutor_case(session, other, detail_location="又一城")
    first = await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    second = await apply_to_case(
        session,
        applicant=other,
        applicant_case=other_case,
        target_case=student_case,
        now=NOW,
    )
    await accept_application(session, application=second.application, actor=student, now=NOW)
    await grant_premium(session, student, days=3, now=NOW)
    with pytest.raises(DomainError, match=r"not_acceptable|case_unavailable"):
        await accept_application(
            session,
            application=first.application,
            actor=student,
            now=NOW + timedelta(hours=13),
        )


async def test_expiry_job_is_idempotent(session: AsyncSession) -> None:
    _student, tutor, student_case, tutor_case = await _pair(session)
    await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    first = await expire_due_applications(session, NOW + timedelta(hours=12))
    second = await expire_due_applications(session, NOW + timedelta(hours=13))
    assert len(first) == 1
    assert first[0].status == ApplicationStatus.MISSED
    assert second == []


async def test_double_accept_is_rejected(session: AsyncSession) -> None:
    student, tutor, student_case, tutor_case = await _pair(session)
    result = await apply_to_case(
        session,
        applicant=tutor,
        applicant_case=tutor_case,
        target_case=student_case,
        now=NOW,
    )
    await accept_application(session, application=result.application, actor=student, now=NOW)
    with pytest.raises(DomainError, match="not_acceptable"):
        await accept_application(session, application=result.application, actor=student, now=NOW)


async def test_concurrent_accepts_create_one_match(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    async with session_factory() as session:
        student = await make_user(session, 4001, username="student")
        tutor_a = await make_user(session, 4002, username="tutora")
        tutor_b = await make_user(session, 4003, username="tutorb")
        student_case = await make_student_case(session, student)
        case_a = await make_tutor_case(session, tutor_a)
        case_b = await make_tutor_case(session, tutor_b, detail_location="又一城")
        app_a = await apply_to_case(
            session,
            applicant=tutor_a,
            applicant_case=case_a,
            target_case=student_case,
            now=NOW,
        )
        app_b = await apply_to_case(
            session,
            applicant=tutor_b,
            applicant_case=case_b,
            target_case=student_case,
            now=NOW,
        )
        await session.commit()
        student_id = student.id
        app_a_id = app_a.application.id
        app_b_id = app_b.application.id

    async def _accept(application_id: int) -> str:
        async with session_factory() as session:
            actor = await session.get(type(student), student_id)
            application = await session.get(type(app_a.application), application_id)
            assert actor is not None
            assert application is not None
            try:
                await accept_application(session, application=application, actor=actor, now=NOW)
                await session.commit()
                return "ok"
            except DomainError as exc:
                await session.rollback()
                return exc.code

    import asyncio

    results = await asyncio.gather(_accept(app_a_id), _accept(app_b_id))
    assert results.count("ok") == 1
    assert "case_unavailable" in results or "not_acceptable" in results
