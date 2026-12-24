from heytutor_core.cases import case_number
from heytutor_core.models import Case, CaseKind
from telegram_bot import texts


def render_card(case: Case, *, include_status: bool = False) -> str:
    subjects = ",".join(_subject_label(item.subject, item.note) for item in case.subjects)
    lines = [
        (
            texts.CARD_STUDENT_TITLE if case.kind == CaseKind.STUDENT else texts.CARD_TUTOR_TITLE
        ).format(number=case_number(case)),
        texts.CARD_SUBJECTS.format(value=subjects),
    ]
    if case.kind == CaseKind.STUDENT:
        lines.append(texts.CARD_GRADE.format(value=f"{case.grade}({case.gender})"))
        lines.append(texts.CARD_STUDENT_FEE.format(value=_fee(case.fee_min, case.fee_max)))
    else:
        lines.append(texts.CARD_TEACH.format(value=_teach_grades(case)))
        lines.append(texts.CARD_EDUCATION.format(value=f"{case.education}（{case.gender}）"))
        lines.append(texts.CARD_TUTOR_FEE.format(value=_fee(case.fee_min, case.fee_max)))
    lines.extend(
        [
            texts.CARD_MODE.format(value=_joined(case.mode)),
            texts.CARD_AREA.format(value=_joined(case.area)),
            texts.CARD_DETAIL.format(value=case.detail_location),
            texts.CARD_SCHEDULE.format(value=_schedule(case)),
        ]
    )
    remarks = _remarks(case)
    if remarks:
        lines.append(texts.CARD_REMARKS.format(value=remarks))
    if include_status and case.status != "open":
        lines.append(_status_label(case.status))
    return "\n".join(lines)


def _joined(value: str) -> str:
    return "、".join(item for item in value.split(",") if item)


def _subject_label(subject: str, note: str | None) -> str:
    if note:
        return f"{subject}({note})"
    return subject


def _fee(minimum: int, maximum: int) -> str:
    if minimum == maximum:
        return texts.FEE_SINGLE.format(amount=minimum)
    return texts.FEE_RANGE.format(minimum=minimum, maximum=maximum)


def _teach_grades(case: Case) -> str:
    if case.teach_grade_min == case.teach_grade_max:
        return case.teach_grade_min or ""
    return texts.GRADE_RANGE.format(minimum=case.teach_grade_min, maximum=case.teach_grade_max)


def _schedule(case: Case) -> str:
    return texts.SCHEDULE.format(
        lessons=case.lessons_per_week,
        hours=_hours(case.minutes_per_lesson),
    )


def _hours(minutes: int) -> str:
    if minutes % 60 == 0:
        return texts.HOURS_WHOLE.format(hours=minutes // 60)
    value = minutes / 60
    rendered = f"{value:.1f}".rstrip("0").rstrip(".")
    return texts.HOURS_FRACTION.format(hours=rendered)


def _remarks(case: Case) -> str:
    parts: list[str] = []
    if case.start_within_days:
        template = texts.START_STUDENT if case.kind == CaseKind.STUDENT else texts.START_TUTOR
        parts.append(template.format(days=case.start_within_days))
    languages = [item for item in case.languages.split(",") if item]
    if languages:
        parts.append(_languages(languages))
    if case.kind == CaseKind.STUDENT and case.no_video:
        parts.append(texts.NO_VIDEO)
    if case.kind == CaseKind.TUTOR and case.free_trial:
        parts.append(texts.FREE_TRIAL)
    if case.remarks:
        parts.append(case.remarks)
    return ",".join(parts)


def _languages(languages: list[str]) -> str:
    if len(languages) == 1:
        return texts.LANGUAGE_ONE.format(language=languages[0])
    if len(languages) == 2:
        return texts.LANGUAGE_TWO.format(first=languages[0], second=languages[1])
    return texts.LANGUAGE_MANY.format(head="、".join(languages[:-1]), last=languages[-1])


def _status_label(status: str) -> str:
    return {
        "matched": texts.STATUS_MATCHED,
        "closed": texts.STATUS_CLOSED,
        "hidden": texts.STATUS_HIDDEN,
        "removed": texts.STATUS_REMOVED,
    }.get(status, status)
