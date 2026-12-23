import re
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from heytutor_core.errors import DomainError
from heytutor_core.models import User

_PHONE_SEPARATORS = re.compile(r"[\s\-()]")
_E164_DIGITS = re.compile(r"^[1-9]\d{7,14}$")


def is_premium(user: User, now: datetime) -> bool:
    return user.premium_until is not None and user.premium_until > now


def has_contact(user: User) -> bool:
    return bool(user.phone) and user.phone_is_whatsapp is not None


def normalize_phone(phone: str, *, typed: bool) -> str:
    cleaned = phone.strip()
    if not cleaned:
        raise DomainError("phone_required")
    compact = _PHONE_SEPARATORS.sub("", cleaned)
    if typed:
        if compact.isdigit() and len(compact) == 8:
            return f"+852{compact}"
        digits = compact[1:] if compact.startswith("+") else ""
        if compact.startswith("+") and _E164_DIGITS.fullmatch(digits):
            return f"+{digits}"
        raise DomainError("invalid_phone")
    digits = compact[1:] if compact.startswith("+") else compact
    if not _E164_DIGITS.fullmatch(digits):
        raise DomainError("invalid_phone")
    return f"+{digits}"


async def get_user_by_telegram_id(session: AsyncSession, telegram_id: int) -> User | None:
    return await session.scalar(select(User).where(User.telegram_id == telegram_id))


async def register_user(
    session: AsyncSession,
    *,
    telegram_id: int,
    username: str | None,
    now: datetime,
) -> User:
    user = await get_user_by_telegram_id(session, telegram_id)
    if user is None:
        user = User(
            telegram_id=telegram_id,
            username=username,
            created_at=now,
            last_active_at=now,
        )
        session.add(user)
        await session.flush()
        return user
    if username and user.username != username:
        user.username = username
    user.last_active_at = now
    await session.flush()
    return user


async def set_phone(
    session: AsyncSession,
    user: User,
    phone: str,
    *,
    typed: bool = False,
) -> User:
    normalized = normalize_phone(phone, typed=typed)
    if user.phone != normalized:
        user.phone_is_whatsapp = None
    user.phone = normalized
    await session.flush()
    return user


async def set_whatsapp(session: AsyncSession, user: User, is_whatsapp: bool) -> User:
    if not user.phone:
        raise DomainError("phone_required")
    user.phone_is_whatsapp = is_whatsapp
    await session.flush()
    return user


async def set_wechat(session: AsyncSession, user: User, wechat: str | None) -> User:
    if wechat is None:
        user.wechat = ""
        await session.flush()
        return user
    cleaned = wechat.strip()
    if not cleaned:
        raise DomainError("wechat_required")
    if len(cleaned) > 64:
        raise DomainError("wechat_too_long")
    user.wechat = cleaned
    await session.flush()
    return user


async def grant_premium(
    session: AsyncSession,
    user: User,
    *,
    days: int,
    now: datetime,
) -> User:
    if days <= 0:
        raise DomainError("invalid_premium_days")
    start = user.premium_until if is_premium(user, now) else now
    assert start is not None
    user.premium_until = start + timedelta(days=days)
    await session.flush()
    return user


async def ban_user(session: AsyncSession, user: User) -> User:
    user.is_banned = True
    await session.flush()
    return user


async def touch_activity(session: AsyncSession, user: User, now: datetime) -> None:
    user.last_active_at = now
    await session.flush()
