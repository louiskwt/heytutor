from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from heytutor_core.cases import get_case, restore_case
from heytutor_core.errors import DomainError
from heytutor_core.models import (
    Application,
    ApplicationStatus,
    Case,
    CaseKind,
    CaseStatus,
    HiddenReason,
    Match,
    User,
)
from heytutor_core.users import is_premium

WINDOW = timedelta(hours=12)


@dataclass
class ApplyResult:
    application: Application
    reverse: Application | None = None


def effective_status(application: Application, now: datetime) -> str:
    if application.status == ApplicationStatus.PENDING and now >= application.expires_at:
        return ApplicationStatus.MISSED
    return application.status


async def get_application(session: AsyncSession, application_id: int) -> Application | None:
    return await session.get(Application, application_id)


async def apply_to_case(
    session: AsyncSession,
    *,
    applicant: User,
    applicant_case: Case,
    target_case: Case,
    now: datetime,
) -> ApplyResult:
    if applicant.is_banned:
        raise DomainError("banned")
    if applicant_case.owner_id != applicant.id:
        raise DomainError("not_owner")
    if applicant_case.id == target_case.id or applicant_case.owner_id == target_case.owner_id:
        raise DomainError("own_case")
    if applicant_case.kind == target_case.kind:
        raise DomainError("same_kind")
    if applicant_case.status != CaseStatus.OPEN or target_case.status != CaseStatus.OPEN:
        raise DomainError("case_unavailable")
    if target_case.owner_id is None:
        raise DomainError("case_unavailable")

    reverse = await session.scalar(
        select(Application).where(
            Application.applicant_case_id == target_case.id,
            Application.target_case_id == applicant_case.id,
            Application.status == ApplicationStatus.PENDING,
        )
    )
    if reverse is not None and now < reverse.expires_at:
        return ApplyResult(application=reverse, reverse=reverse)

    student_case_id, tutor_user_id = _pair_ids(applicant_case, target_case)
    declined = await session.scalar(
        select(Application).where(
            Application.student_case_id == student_case_id,
            Application.tutor_user_id == tutor_user_id,
            Application.applicant_user_id == applicant.id,
            Application.status == ApplicationStatus.DECLINED,
        )
    )
    if declined is not None:
        raise DomainError("declined_before")

    previous = await session.scalar(
        select(Application)
        .where(
            Application.applicant_case_id == applicant_case.id,
            Application.target_case_id == target_case.id,
        )
        .order_by(Application.created_at.desc())
    )
    if previous is not None:
        status = effective_status(previous, now)
        if status == ApplicationStatus.PENDING:
            raise DomainError("already_pending")
        if status == ApplicationStatus.DECLINED:
            raise DomainError("declined_before")
        if status in {
            ApplicationStatus.MISSED,
            ApplicationStatus.WITHDRAWN,
            ApplicationStatus.CLOSED,
        }:
            if now < previous.created_at + WINDOW:
                raise DomainError("cooldown")
            if previous.status == ApplicationStatus.PENDING:
                previous.status = ApplicationStatus.MISSED
            if previous.status == ApplicationStatus.MISSED:
                previous.status = ApplicationStatus.CLOSED

    application = Application(
        applicant_case_id=applicant_case.id,
        target_case_id=target_case.id,
        applicant_user_id=applicant.id,
        recipient_user_id=target_case.owner_id,
        student_case_id=student_case_id,
        tutor_user_id=tutor_user_id,
        status=ApplicationStatus.PENDING,
        created_at=now,
        expires_at=now + WINDOW,
    )
    session.add(application)
    await session.flush()
    return ApplyResult(application=application)


async def accept_application(
    session: AsyncSession,
    *,
    application: Application,
    actor: User,
    now: datetime,
) -> Match:
    if application.recipient_user_id != actor.id:
        raise DomainError("wrong_user")
    status = effective_status(application, now)
    if status == ApplicationStatus.PENDING:
        pass
    elif status == ApplicationStatus.MISSED:
        if not is_premium(actor, now):
            raise DomainError("premium_required")
    else:
        raise DomainError("not_acceptable")

    applicant_case = await get_case(session, application.applicant_case_id)
    target_case = await get_case(session, application.target_case_id)
    if applicant_case is None or target_case is None:
        raise DomainError("case_unavailable")
    await _ensure_acceptable(session, applicant_case, now)
    await _ensure_acceptable(session, target_case, now)

    student_case = applicant_case if applicant_case.kind == CaseKind.STUDENT else target_case
    tutor_case = applicant_case if applicant_case.kind == CaseKind.TUTOR else target_case

    claimed = await session.execute(
        update(Case)
        .where(Case.id == student_case.id, Case.status == CaseStatus.OPEN)
        .values(status=CaseStatus.MATCHED, updated_at=now)
    )
    if claimed.rowcount != 1:
        raise DomainError("case_unavailable")

    application.status = ApplicationStatus.ACCEPTED
    application.responded_at = now
    match = Match(
        application_id=application.id,
        student_case_id=student_case.id,
        tutor_case_id=tutor_case.id,
        student_user_id=student_case.owner_id,
        tutor_user_id=tutor_case.owner_id,
        created_at=now,
    )
    session.add(match)
    actor.consecutive_misses = 0
    await _close_student_applications(session, student_case.id, application.id, now)
    await session.flush()
    return match


async def decline_application(
    session: AsyncSession,
    *,
    application: Application,
    actor: User,
    now: datetime,
) -> Application:
    if application.recipient_user_id != actor.id:
        raise DomainError("wrong_user")
    if effective_status(application, now) != ApplicationStatus.PENDING:
        raise DomainError("not_acceptable")
    application.status = ApplicationStatus.DECLINED
    application.responded_at = now
    actor.consecutive_misses = 0
    await session.flush()
    return application


async def withdraw_application(
    session: AsyncSession,
    *,
    application: Application,
    actor: User,
    now: datetime,
) -> Application:
    if application.applicant_user_id != actor.id:
        raise DomainError("wrong_user")
    if effective_status(application, now) != ApplicationStatus.PENDING:
        raise DomainError("not_acceptable")
    application.status = ApplicationStatus.WITHDRAWN
    application.responded_at = now
    await session.flush()
    return application


async def expire_due_applications(session: AsyncSession, now: datetime) -> list[Application]:
    result = await session.scalars(
        select(Application).where(
            Application.status == ApplicationStatus.PENDING,
            Application.expires_at <= now,
        )
    )
    expired: list[Application] = []
    for application in result:
        application.status = ApplicationStatus.MISSED
        recipient = await session.get(User, application.recipient_user_id)
        if recipient is not None:
            recipient.consecutive_misses += 1
        expired.append(application)
    await session.flush()
    return expired


async def list_applications_for_user(
    session: AsyncSession,
    user_id: int,
) -> list[Application]:
    result = await session.scalars(
        select(Application)
        .where(
            (Application.applicant_user_id == user_id) | (Application.recipient_user_id == user_id)
        )
        .order_by(Application.created_at.desc())
    )
    return list(result)


async def list_matches_for_user(session: AsyncSession, user_id: int) -> list[Match]:
    result = await session.scalars(
        select(Match)
        .where((Match.student_user_id == user_id) | (Match.tutor_user_id == user_id))
        .order_by(Match.created_at.desc())
    )
    return list(result)


def _pair_ids(applicant_case: Case, target_case: Case) -> tuple[int, int]:
    if applicant_case.kind == CaseKind.STUDENT:
        assert target_case.owner_id is not None
        return applicant_case.id, target_case.owner_id
    assert applicant_case.owner_id is not None
    return target_case.id, applicant_case.owner_id


async def _ensure_acceptable(session: AsyncSession, case: Case, now: datetime) -> None:
    if case.status == CaseStatus.OPEN:
        return
    if case.status == CaseStatus.HIDDEN and case.hidden_reason == HiddenReason.INACTIVE:
        await restore_case(session, case, now=now, as_admin=True)
        return
    raise DomainError("case_unavailable")


async def _close_student_applications(
    session: AsyncSession,
    student_case_id: int,
    accepted_id: int,
    now: datetime,
) -> None:
    result = await session.scalars(
        select(Application).where(
            Application.student_case_id == student_case_id,
            Application.id != accepted_id,
            Application.status.in_((ApplicationStatus.PENDING, ApplicationStatus.MISSED)),
        )
    )
    for application in result:
        application.status = ApplicationStatus.CLOSED
        application.responded_at = now
