from dataclasses import dataclass, field
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from heytutor_core.choices import AREAS, EDUCATIONS, GENDERS, GRADES, LANGUAGES, MODES, SUBJECTS
from heytutor_core.errors import DomainError
from heytutor_core.models import (
    Application,
    ApplicationStatus,
    Case,
    CaseKind,
    CaseStatus,
    CaseSubject,
    HiddenReason,
    User,
)
from heytutor_core.validation import contains_contact

ACTIVE_STATUSES = (CaseStatus.OPEN, CaseStatus.HIDDEN)


@dataclass
class SubjectInput:
    subject: str
    note: str | None = None


@dataclass
class CaseInput:
    kind: str
    gender: str
    subjects: list[SubjectInput]
    fee_min: int
    fee_max: int
    modes: list[str]
    areas: list[str]
    detail_location: str
    lessons_per_week: int
    minutes_per_lesson: int
    languages: list[str] = field(default_factory=list)
    grade: str | None = None
    education: str | None = None
    teach_grade_min: str | None = None
    teach_grade_max: str | None = None
    start_within_days: int | None = None
    no_video: bool = False
    free_trial: bool = False
    remarks: str | None = None


def case_number(case: Case) -> str:
    prefix = "S" if case.kind == CaseKind.STUDENT else "T"
    return f"{prefix}{case.id}"


async def get_case(session: AsyncSession, case_id: int) -> Case | None:
    return await session.scalar(
        select(Case).options(selectinload(Case.subjects)).where(Case.id == case_id)
    )


async def list_user_cases(session: AsyncSession, user_id: int) -> list[Case]:
    result = await session.scalars(
        select(Case)
        .options(selectinload(Case.subjects))
        .where(Case.owner_id == user_id, Case.status != CaseStatus.REMOVED)
        .order_by(Case.id)
    )
    return list(result)


async def list_open_cases(session: AsyncSession, user_id: int, kind: str) -> list[Case]:
    result = await session.scalars(
        select(Case)
        .options(selectinload(Case.subjects))
        .where(
            Case.owner_id == user_id,
            Case.kind == kind,
            Case.status == CaseStatus.OPEN,
        )
        .order_by(Case.id)
    )
    return list(result)


def validate_case_input(data: CaseInput) -> None:
    if data.kind not in {CaseKind.STUDENT, CaseKind.TUTOR}:
        raise DomainError("invalid_kind")
    if data.gender not in GENDERS:
        raise DomainError("invalid_gender")
    if not data.subjects:
        raise DomainError("no_subjects")
    for item in data.subjects:
        if item.subject not in SUBJECTS:
            raise DomainError("invalid_subject")
    if data.fee_min <= 0 or data.fee_max <= 0 or data.fee_min > data.fee_max:
        raise DomainError("invalid_fee")
    if not data.modes or any(mode not in MODES for mode in data.modes):
        raise DomainError("invalid_mode")
    if len(set(data.modes)) != len(data.modes):
        raise DomainError("invalid_mode")
    if not data.areas or any(area not in AREAS for area in data.areas):
        raise DomainError("invalid_area")
    if len(set(data.areas)) != len(data.areas):
        raise DomainError("invalid_area")
    if data.lessons_per_week <= 0 or data.minutes_per_lesson <= 0:
        raise DomainError("invalid_schedule")
    if any(language not in LANGUAGES for language in data.languages):
        raise DomainError("invalid_language")
    detail = data.detail_location.strip()
    if not detail:
        raise DomainError("detail_required")
    if contains_contact(detail):
        raise DomainError("contact_in_text")
    remarks = (data.remarks or "").strip()
    if len(remarks) > 200:
        raise DomainError("remarks_too_long")
    if remarks and contains_contact(remarks):
        raise DomainError("contact_in_text")
    if data.start_within_days is not None and data.start_within_days <= 0:
        raise DomainError("invalid_start")
    if data.kind == CaseKind.STUDENT:
        if data.grade not in GRADES:
            raise DomainError("invalid_grade")
        if data.education or data.teach_grade_min or data.teach_grade_max:
            raise DomainError("invalid_student_fields")
    else:
        if data.education not in EDUCATIONS:
            raise DomainError("invalid_education")
        if data.teach_grade_min not in GRADES or data.teach_grade_max not in GRADES:
            raise DomainError("invalid_teach_grade")
        if GRADES.index(data.teach_grade_min) > GRADES.index(data.teach_grade_max):
            raise DomainError("teach_grade_reversed")
        if data.grade:
            raise DomainError("invalid_tutor_fields")


async def create_case(
    session: AsyncSession,
    owner: User,
    data: CaseInput,
    now: datetime,
    *,
    is_seed: bool = False,
) -> Case:
    if owner.is_banned:
        raise DomainError("banned")
    validate_case_input(data)
    if data.kind == CaseKind.TUTOR:
        existing = await session.scalar(
            select(Case).where(
                Case.owner_id == owner.id,
                Case.kind == CaseKind.TUTOR,
                Case.status == CaseStatus.OPEN,
            )
        )
        if existing is not None:
            raise DomainError("tutor_case_exists")
    case = Case(
        owner_id=owner.id,
        kind=data.kind,
        gender=data.gender,
        grade=data.grade,
        teach_grade_min=data.teach_grade_min,
        teach_grade_max=data.teach_grade_max,
        education=data.education,
        fee_min=data.fee_min,
        fee_max=data.fee_max,
        mode=",".join(data.modes),
        area=",".join(data.areas),
        detail_location=data.detail_location.strip(),
        lessons_per_week=data.lessons_per_week,
        minutes_per_lesson=data.minutes_per_lesson,
        start_within_days=data.start_within_days,
        languages=",".join(data.languages),
        no_video=data.no_video,
        free_trial=data.free_trial,
        remarks=(data.remarks or "").strip() or None,
        status=CaseStatus.OPEN,
        is_seed=is_seed,
        created_at=now,
        updated_at=now,
    )
    session.add(case)
    await session.flush()
    for position, item in enumerate(data.subjects):
        session.add(
            CaseSubject(
                case_id=case.id,
                subject=item.subject,
                note=(item.note or "").strip() or None,
                position=position,
            )
        )
    await session.flush()
    return await get_case(session, case.id)  # type: ignore[return-value]


async def edit_case(
    session: AsyncSession,
    owner: User,
    case: Case,
    data: CaseInput,
    now: datetime,
) -> Case:
    if case.owner_id != owner.id:
        raise DomainError("not_owner")
    if case.status not in {CaseStatus.OPEN, CaseStatus.HIDDEN}:
        raise DomainError("case_not_editable")
    if data.kind != case.kind:
        raise DomainError("kind_locked")
    validate_case_input(data)
    case.gender = data.gender
    case.grade = data.grade
    case.teach_grade_min = data.teach_grade_min
    case.teach_grade_max = data.teach_grade_max
    case.education = data.education
    case.fee_min = data.fee_min
    case.fee_max = data.fee_max
    case.mode = ",".join(data.modes)
    case.area = ",".join(data.areas)
    case.detail_location = data.detail_location.strip()
    case.lessons_per_week = data.lessons_per_week
    case.minutes_per_lesson = data.minutes_per_lesson
    case.start_within_days = data.start_within_days
    case.languages = ",".join(data.languages)
    case.no_video = data.no_video
    case.free_trial = data.free_trial
    case.remarks = (data.remarks or "").strip() or None
    case.updated_at = now
    case.subjects.clear()
    await session.flush()
    for position, item in enumerate(data.subjects):
        case.subjects.append(
            CaseSubject(
                subject=item.subject,
                note=(item.note or "").strip() or None,
                position=position,
            )
        )
    await session.flush()
    return case


async def close_case(session: AsyncSession, owner: User, case: Case, now: datetime) -> Case:
    if case.owner_id != owner.id:
        raise DomainError("not_owner")
    if case.status in {CaseStatus.MATCHED, CaseStatus.CLOSED, CaseStatus.REMOVED}:
        raise DomainError("case_not_open")
    case.status = CaseStatus.CLOSED
    case.hidden_reason = None
    case.updated_at = now
    await _close_open_applications(session, case.id, now)
    await session.flush()
    return case


async def hide_case(
    session: AsyncSession,
    case: Case,
    *,
    reason: str,
    now: datetime,
    actor: User | None = None,
    note: str | None = None,
) -> Case:
    if reason not in {HiddenReason.OWNER, HiddenReason.INACTIVE, HiddenReason.ADMIN}:
        raise DomainError("invalid_hide_reason")
    if reason != HiddenReason.ADMIN and (actor is None or case.owner_id != actor.id):
        raise DomainError("not_owner")
    if case.status != CaseStatus.OPEN:
        raise DomainError("case_not_open")
    if reason == HiddenReason.ADMIN and not (note or "").strip():
        raise DomainError("reason_required")
    case.status = CaseStatus.HIDDEN
    case.hidden_reason = reason
    case.hidden_note = (note or "").strip() or None
    case.updated_at = now
    await session.flush()
    return case


async def restore_case(
    session: AsyncSession,
    case: Case,
    *,
    now: datetime,
    actor: User | None = None,
    as_admin: bool = False,
) -> Case:
    if case.status != CaseStatus.HIDDEN:
        raise DomainError("case_not_hidden")
    if case.hidden_reason == HiddenReason.ADMIN and not as_admin:
        raise DomainError("admin_hidden")
    if not as_admin and (actor is None or case.owner_id != actor.id):
        raise DomainError("not_owner")
    if case.kind == CaseKind.TUTOR and case.owner_id is not None:
        other = await session.scalar(
            select(Case).where(
                Case.owner_id == case.owner_id,
                Case.kind == CaseKind.TUTOR,
                Case.status == CaseStatus.OPEN,
                Case.id != case.id,
            )
        )
        if other is not None:
            raise DomainError("tutor_case_exists")
    case.status = CaseStatus.OPEN
    case.hidden_reason = None
    case.hidden_note = None
    case.inactivity_prompted_at = None
    case.updated_at = now
    await session.flush()
    return case


async def remove_case(
    session: AsyncSession,
    case: Case,
    *,
    now: datetime,
    note: str,
) -> Case:
    if not note.strip():
        raise DomainError("reason_required")
    if case.status == CaseStatus.REMOVED:
        raise DomainError("already_removed")
    case.status = CaseStatus.REMOVED
    case.hidden_reason = None
    case.hidden_note = note.strip()
    case.updated_at = now
    await _close_open_applications(session, case.id, now)
    await session.flush()
    return case


async def mark_posted(
    session: AsyncSession,
    case: Case,
    *,
    channel_id: str,
    message_id: int,
) -> None:
    case.channel_id = channel_id
    case.message_id = message_id
    await session.flush()


async def _close_open_applications(session: AsyncSession, case_id: int, now: datetime) -> None:
    result = await session.scalars(
        select(Application).where(
            Application.status.in_((ApplicationStatus.PENDING, ApplicationStatus.MISSED)),
            (Application.applicant_case_id == case_id) | (Application.target_case_id == case_id),
        )
    )
    for application in result:
        application.status = ApplicationStatus.CLOSED
        application.responded_at = now
