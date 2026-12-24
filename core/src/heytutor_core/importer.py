import csv
import json
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from heytutor_core.cases import CaseInput, SubjectInput, validate_case_input
from heytutor_core.errors import DomainError
from heytutor_core.models import Case, CaseStatus, CaseSubject, Claim


@dataclass
class ImportErrorRow:
    line: int
    message: str


@dataclass
class ImportResult:
    created: int
    skipped: int
    errors: list[ImportErrorRow]
    tokens: list[str]


async def import_profiles(
    session: AsyncSession,
    path: Path,
    *,
    now: datetime,
    claim_days: int = 30,
) -> ImportResult:
    errors: list[ImportErrorRow] = []
    tokens: list[str] = []
    created = 0
    skipped = 0
    seen: set[str] = set()
    with path.open(newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        for line, row in enumerate(reader, start=2):
            source_key = (row.get("source_key") or "").strip()
            if not source_key:
                errors.append(ImportErrorRow(line, "missing source_key"))
                continue
            if source_key in seen:
                errors.append(ImportErrorRow(line, "duplicate row"))
                continue
            seen.add(source_key)
            existing = await session.scalar(select(Claim).where(Claim.source_key == source_key))
            if existing is not None:
                skipped += 1
                tokens.append(existing.token)
                continue
            try:
                data = _row_to_input(row)
                validate_case_input(data)
            except (DomainError, ValueError, KeyError) as exc:
                errors.append(ImportErrorRow(line, str(exc)))
                continue
            case = Case(
                owner_id=None,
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
                detail_location=data.detail_location,
                lessons_per_week=data.lessons_per_week,
                minutes_per_lesson=data.minutes_per_lesson,
                start_within_days=data.start_within_days,
                languages=",".join(data.languages),
                no_video=data.no_video,
                free_trial=data.free_trial,
                remarks=data.remarks,
                status=CaseStatus.HIDDEN,
                hidden_reason="owner",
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
                        note=item.note,
                        position=position,
                    )
                )
            token = secrets.token_urlsafe(16)
            session.add(
                Claim(
                    token=token,
                    case_id=case.id,
                    expires_at=now + timedelta(days=claim_days),
                    source_key=source_key,
                    payload=json.dumps(row, ensure_ascii=False),
                )
            )
            tokens.append(token)
            created += 1
    await session.flush()
    return ImportResult(created=created, skipped=skipped, errors=errors, tokens=tokens)


async def claim_profile(
    session: AsyncSession,
    *,
    token: str,
    user_id: int,
    now: datetime,
) -> Case:
    claim = await session.scalar(select(Claim).where(Claim.token == token))
    if claim is None or claim.claimed_at is not None or claim.expires_at <= now:
        raise DomainError("claim_unavailable")
    case = await session.get(Case, claim.case_id)
    if case is None:
        raise DomainError("claim_unavailable")
    if case.kind == "tutor":
        existing = await session.scalar(
            select(Case).where(
                Case.owner_id == user_id,
                Case.kind == "tutor",
                Case.status == CaseStatus.OPEN,
            )
        )
        if existing is not None:
            raise DomainError("tutor_case_exists")
    case.owner_id = user_id
    case.status = CaseStatus.OPEN
    case.hidden_reason = None
    case.updated_at = now
    claim.claimed_at = now
    claim.claimed_by_user_id = user_id
    await session.flush()
    return case


def _split_choices(raw: str) -> list[str]:
    return [part.strip() for part in raw.replace("、", ",").split(",") if part.strip()]


def _row_to_input(row: dict[str, str]) -> CaseInput:
    subjects = []
    for part in (row.get("subjects") or "").split("|"):
        part = part.strip()
        if not part:
            continue
        if "(" in part and part.endswith(")"):
            subject, note = part[:-1].split("(", 1)
            subjects.append(SubjectInput(subject, note))
        else:
            subjects.append(SubjectInput(part))
    languages = [item for item in (row.get("languages") or "").split(",") if item]
    return CaseInput(
        kind=row["kind"].strip(),
        gender=row["gender"].strip(),
        subjects=subjects,
        fee_min=int(row["fee_min"]),
        fee_max=int(row["fee_max"]),
        modes=_split_choices(row["mode"]),
        areas=_split_choices(row["area"]),
        detail_location=row["detail_location"].strip(),
        lessons_per_week=int(row["lessons_per_week"]),
        minutes_per_lesson=int(row["minutes_per_lesson"]),
        languages=languages,
        grade=(row.get("grade") or "").strip() or None,
        education=(row.get("education") or "").strip() or None,
        teach_grade_min=(row.get("teach_grade_min") or "").strip() or None,
        teach_grade_max=(row.get("teach_grade_max") or "").strip() or None,
        start_within_days=int(row["start_within_days"]) if row.get("start_within_days") else None,
        no_video=(row.get("no_video") or "").strip() in {"1", "true", "是"},
        free_trial=(row.get("free_trial") or "").strip() in {"1", "true", "是"},
        remarks=(row.get("remarks") or "").strip() or None,
    )
