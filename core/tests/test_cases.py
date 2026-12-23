import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from helpers import (
    NOW,
    make_student_case,
    make_tutor_case,
    make_user,
    student_input,
    tutor_input,
)
from heytutor_core.cases import (
    close_case,
    create_case,
    edit_case,
    hide_case,
    restore_case,
)
from heytutor_core.errors import DomainError
from heytutor_core.models import CaseStatus, HiddenReason


async def test_create_rejects_missing_subjects(session: AsyncSession) -> None:
    user = await make_user(session, 2001)
    with pytest.raises(DomainError, match="no_subjects"):
        await create_case(session, user, student_input(subjects=[]), NOW)


async def test_create_rejects_non_positive_fee(session: AsyncSession) -> None:
    user = await make_user(session, 2002)
    with pytest.raises(DomainError, match="invalid_fee"):
        await create_case(session, user, student_input(fee_min=0), NOW)


async def test_create_rejects_contact_details(session: AsyncSession) -> None:
    user = await make_user(session, 2003)
    with pytest.raises(DomainError, match="contact_in_text"):
        await create_case(session, user, student_input(detail_location="電話91234567"), NOW)


async def test_create_rejects_long_remarks(session: AsyncSession) -> None:
    user = await make_user(session, 2004)
    with pytest.raises(DomainError, match="remarks_too_long"):
        await create_case(session, user, student_input(remarks="字" * 201), NOW)


async def test_banned_user_cannot_create_case(session: AsyncSession) -> None:
    user = await make_user(session, 2005)
    user.is_banned = True
    with pytest.raises(DomainError, match="banned"):
        await create_case(session, user, student_input(), NOW)


async def test_reversed_teach_grades_are_rejected(session: AsyncSession) -> None:
    user = await make_user(session, 2006)
    with pytest.raises(DomainError, match="teach_grade_reversed"):
        await create_case(
            session,
            user,
            tutor_input(teach_grade_min="中六", teach_grade_max="中一"),
            NOW,
        )


async def test_edit_by_non_owner_is_rejected(session: AsyncSession) -> None:
    owner = await make_user(session, 2007)
    other = await make_user(session, 2008)
    case = await make_student_case(session, owner)
    with pytest.raises(DomainError, match="not_owner"):
        await edit_case(session, other, case, student_input(grade="中五"), NOW)


async def test_matched_case_cannot_be_edited(session: AsyncSession) -> None:
    owner = await make_user(session, 2009)
    case = await make_student_case(session, owner)
    case.status = CaseStatus.MATCHED
    with pytest.raises(DomainError, match="case_not_editable"):
        await edit_case(session, owner, case, student_input(), NOW)


async def test_owner_cannot_restore_admin_hidden_case(session: AsyncSession) -> None:
    owner = await make_user(session, 2010)
    case = await make_student_case(session, owner)
    await hide_case(session, case, reason=HiddenReason.ADMIN, now=NOW, note="不當內容")
    with pytest.raises(DomainError, match="admin_hidden"):
        await restore_case(session, case, now=NOW, actor=owner)


async def test_tutor_cannot_restore_while_another_case_is_open(session: AsyncSession) -> None:
    owner = await make_user(session, 2011)
    first = await make_tutor_case(session, owner)
    await hide_case(session, first, reason=HiddenReason.OWNER, now=NOW, actor=owner)
    await make_tutor_case(session, owner, detail_location="又一城")
    with pytest.raises(DomainError, match="tutor_case_exists"):
        await restore_case(session, first, now=NOW, actor=owner)


async def test_close_marks_case_closed(session: AsyncSession) -> None:
    owner = await make_user(session, 2012)
    case = await make_student_case(session, owner)
    await close_case(session, owner, case, NOW)
    assert case.status == CaseStatus.CLOSED
