from datetime import UTC, datetime

from heytutor_core.choices import AREAS, EDUCATIONS, GENDERS, GRADES, LANGUAGES, MODES, SUBJECTS
from heytutor_core.models import Case, CaseSubject
from telegram_bot.cards import render_card
from telegram_bot.texts import (
    AREA_LABELS,
    EDUCATION_LABELS,
    GENDER_LABELS,
    GRADE_LABELS,
    LANGUAGE_LABELS,
    MODE_LABELS,
    SUBJECT_LABELS,
)

NOW = datetime(2026, 12, 22, 12, 0, tzinfo=UTC)

STUDENT_CARD = """學生個案：S1024
科目：英文,數學(英文卷)
年級：中四(女)
學費：$200 - 240 /每小時
模式：上門 1 對 1
地點：觀塘
詳細地點：安泰邨
堂數/時間：每星期2堂 ｜1.5小時每堂
備註：期望最快上課時間:7天內,粵語授課,不接受視像"""

TUTOR_CARD = """推薦導師檔案：T1025
科目：英文,數學(英文卷)
任教年級：中一至中六
學歷：大學畢業生（男）
收費：$200 - 240 /每小時
模式：私人小組補習班
地點：觀塘
詳細地點：APM
堂數/時間：每星期2堂 ｜1.5小時每堂
備註：最快可以上堂時間:7天內,粵語及普通話授課,免費試堂"""


def _subjects() -> list[CaseSubject]:
    return [
        CaseSubject(subject="英文", position=0),
        CaseSubject(subject="數學", note="英文卷", position=1),
    ]


def test_student_card_matches_template() -> None:
    case = Case(
        id=1024,
        kind="student",
        gender="女",
        grade="中四",
        fee_min=200,
        fee_max=240,
        mode="上門 1 對 1",
        area="觀塘",
        detail_location="安泰邨",
        lessons_per_week=2,
        minutes_per_lesson=90,
        start_within_days=7,
        languages="粵語",
        no_video=True,
        free_trial=False,
        status="open",
        created_at=NOW,
        updated_at=NOW,
    )
    case.subjects = _subjects()
    assert render_card(case) == STUDENT_CARD


def test_tutor_card_matches_template() -> None:
    case = Case(
        id=1025,
        kind="tutor",
        gender="男",
        education="大學畢業生",
        teach_grade_min="中一",
        teach_grade_max="中六",
        fee_min=200,
        fee_max=240,
        mode="私人小組補習班",
        area="觀塘",
        detail_location="APM",
        lessons_per_week=2,
        minutes_per_lesson=90,
        start_within_days=7,
        languages="粵語,普通話",
        no_video=False,
        free_trial=True,
        status="open",
        created_at=NOW,
        updated_at=NOW,
    )
    case.subjects = _subjects()
    assert render_card(case) == TUTOR_CARD


def test_single_price_whole_hour_and_single_grade() -> None:
    case = Case(
        id=7,
        kind="tutor",
        gender="女",
        education="碩士",
        teach_grade_min="中四",
        teach_grade_max="中四",
        fee_min=300,
        fee_max=300,
        mode="視像",
        area="沙田",
        detail_location="網上",
        lessons_per_week=1,
        minutes_per_lesson=60,
        languages="",
        status="open",
        created_at=NOW,
        updated_at=NOW,
    )
    case.subjects = [CaseSubject(subject="英文", position=0)]
    card = render_card(case)
    assert "收費：$300 /每小時" in card
    assert "任教年級：中四" in card
    assert "堂數/時間：每星期1堂 ｜1小時每堂" in card
    assert "備註：" not in card


def test_every_choice_has_a_label() -> None:
    assert set(GRADE_LABELS) == set(GRADES)
    assert set(EDUCATION_LABELS) == set(EDUCATIONS)
    assert set(MODE_LABELS) == set(MODES)
    assert set(AREA_LABELS) == set(AREAS)
    assert set(SUBJECT_LABELS) == set(SUBJECTS)
    assert set(LANGUAGE_LABELS) == set(LANGUAGES)
    assert set(GENDER_LABELS) == set(GENDERS)
