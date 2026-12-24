from datetime import datetime
from enum import StrEnum

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from heytutor_core.db import Base, UTCDateTime


class CaseKind(StrEnum):
    STUDENT = "student"
    TUTOR = "tutor"


class CaseStatus(StrEnum):
    OPEN = "open"
    HIDDEN = "hidden"
    MATCHED = "matched"
    CLOSED = "closed"
    REMOVED = "removed"


class HiddenReason(StrEnum):
    OWNER = "owner"
    INACTIVE = "inactive"
    ADMIN = "admin"


class ApplicationStatus(StrEnum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    DECLINED = "declined"
    WITHDRAWN = "withdrawn"
    MISSED = "missed"
    CLOSED = "closed"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    telegram_id: Mapped[int] = mapped_column(BigInteger, unique=True, nullable=False)
    username: Mapped[str | None] = mapped_column(String(64))
    phone: Mapped[str | None] = mapped_column(String(32))
    phone_is_whatsapp: Mapped[bool | None] = mapped_column(Boolean)
    wechat: Mapped[str | None] = mapped_column(String(64))
    premium_until: Mapped[datetime | None] = mapped_column(UTCDateTime())
    is_banned: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    last_active_at: Mapped[datetime | None] = mapped_column(UTCDateTime())
    consecutive_misses: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), nullable=False)

    cases: Mapped[list["Case"]] = relationship(back_populates="owner")


class Case(Base):
    __tablename__ = "cases"
    __table_args__ = (
        CheckConstraint("kind IN ('student', 'tutor')", name="ck_cases_kind"),
        CheckConstraint(
            "status IN ('open', 'hidden', 'matched', 'closed', 'removed')",
            name="ck_cases_status",
        ),
        CheckConstraint("gender IN ('男', '女')", name="ck_cases_gender"),
        CheckConstraint("fee_min > 0 AND fee_max >= fee_min", name="ck_cases_fee"),
        CheckConstraint("lessons_per_week > 0", name="ck_cases_lessons"),
        CheckConstraint("minutes_per_lesson > 0", name="ck_cases_minutes"),
        CheckConstraint(
            "("
            "kind = 'student' AND grade IS NOT NULL AND education IS NULL "
            "AND teach_grade_min IS NULL AND teach_grade_max IS NULL"
            ") OR ("
            "kind = 'tutor' AND grade IS NULL AND education IS NOT NULL "
            "AND teach_grade_min IS NOT NULL AND teach_grade_max IS NOT NULL"
            ")",
            name="ck_cases_kind_fields",
        ),
        CheckConstraint(
            "hidden_reason IS NULL OR hidden_reason IN ('owner', 'inactive', 'admin')",
            name="ck_cases_hidden_reason",
        ),
        Index(
            "uq_one_active_tutor_case",
            "owner_id",
            unique=True,
            sqlite_where=text("kind = 'tutor' AND status = 'open' AND owner_id IS NOT NULL"),
            postgresql_where=text("kind = 'tutor' AND status = 'open' AND owner_id IS NOT NULL"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    owner_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    kind: Mapped[str] = mapped_column(String(16), nullable=False)
    gender: Mapped[str] = mapped_column(String(4), nullable=False)
    grade: Mapped[str | None] = mapped_column(String(16))
    teach_grade_min: Mapped[str | None] = mapped_column(String(16))
    teach_grade_max: Mapped[str | None] = mapped_column(String(16))
    education: Mapped[str | None] = mapped_column(String(32))
    fee_min: Mapped[int] = mapped_column(Integer, nullable=False)
    fee_max: Mapped[int] = mapped_column(Integer, nullable=False)
    mode: Mapped[str] = mapped_column(String(64), nullable=False)
    area: Mapped[str] = mapped_column(String(256), nullable=False)
    detail_location: Mapped[str] = mapped_column(String(80), nullable=False)
    lessons_per_week: Mapped[int] = mapped_column(Integer, nullable=False)
    minutes_per_lesson: Mapped[int] = mapped_column(Integer, nullable=False)
    start_within_days: Mapped[int | None] = mapped_column(Integer)
    languages: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    no_video: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    free_trial: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    remarks: Mapped[str | None] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(16), nullable=False, default=CaseStatus.OPEN)
    hidden_reason: Mapped[str | None] = mapped_column(String(16))
    hidden_note: Mapped[str | None] = mapped_column(String(200))
    channel_id: Mapped[str | None] = mapped_column(String(64))
    message_id: Mapped[int | None] = mapped_column(Integer)
    inactivity_prompted_at: Mapped[datetime | None] = mapped_column(UTCDateTime())
    is_seed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime(), nullable=False)

    owner: Mapped[User | None] = relationship(back_populates="cases")
    subjects: Mapped[list["CaseSubject"]] = relationship(
        back_populates="case",
        cascade="all, delete-orphan",
        order_by="CaseSubject.position",
    )


class CaseSubject(Base):
    __tablename__ = "case_subjects"
    __table_args__ = (UniqueConstraint("case_id", "position", name="uq_case_subject_position"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    case_id: Mapped[int] = mapped_column(ForeignKey("cases.id"), nullable=False)
    subject: Mapped[str] = mapped_column(String(32), nullable=False)
    note: Mapped[str | None] = mapped_column(String(32))
    position: Mapped[int] = mapped_column(Integer, nullable=False)

    case: Mapped[Case] = relationship(back_populates="subjects")


class Application(Base):
    __tablename__ = "applications"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'accepted', 'declined', 'withdrawn', 'missed', 'closed')",
            name="ck_applications_status",
        ),
        Index(
            "uq_pending_application_pair",
            "applicant_case_id",
            "target_case_id",
            unique=True,
            sqlite_where=text("status = 'pending'"),
            postgresql_where=text("status = 'pending'"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    applicant_case_id: Mapped[int] = mapped_column(ForeignKey("cases.id"), nullable=False)
    target_case_id: Mapped[int] = mapped_column(ForeignKey("cases.id"), nullable=False)
    applicant_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    recipient_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    student_case_id: Mapped[int] = mapped_column(ForeignKey("cases.id"), nullable=False)
    tutor_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime(), nullable=False)
    responded_at: Mapped[datetime | None] = mapped_column(UTCDateTime())
    expiry_notified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class Match(Base):
    __tablename__ = "matches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id"), unique=True, nullable=False
    )
    student_case_id: Mapped[int] = mapped_column(ForeignKey("cases.id"), nullable=False)
    tutor_case_id: Mapped[int] = mapped_column(ForeignKey("cases.id"), nullable=False)
    student_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    tutor_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), nullable=False)


class Claim(Base):
    __tablename__ = "claims"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    token: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    case_id: Mapped[int] = mapped_column(ForeignKey("cases.id"), unique=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime(), nullable=False)
    claimed_at: Mapped[datetime | None] = mapped_column(UTCDateTime())
    claimed_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    source_key: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    payload: Mapped[str] = mapped_column(Text, nullable=False)
