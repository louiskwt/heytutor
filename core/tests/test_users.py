from datetime import timedelta

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from helpers import NOW, make_user
from heytutor_core.errors import DomainError
from heytutor_core.users import (
    grant_premium,
    has_contact,
    is_premium,
    normalize_phone,
    register_user,
    set_phone,
    set_wechat,
    set_whatsapp,
)


async def test_registering_twice_returns_same_user(session: AsyncSession) -> None:
    first = await make_user(session, 1001, username="old")
    second = await register_user(session, telegram_id=1001, username="new", now=NOW)
    assert first.id == second.id
    assert second.username == "new"


async def test_premium_ends_at_the_exact_second(session: AsyncSession) -> None:
    user = await make_user(session, 1002)
    await grant_premium(session, user, days=1, now=NOW)
    assert is_premium(user, NOW + timedelta(days=1) - timedelta(seconds=1))
    assert not is_premium(user, NOW + timedelta(days=1))


async def test_extending_active_premium_adds_to_existing_end(session: AsyncSession) -> None:
    user = await make_user(session, 1003)
    await grant_premium(session, user, days=2, now=NOW)
    await grant_premium(session, user, days=3, now=NOW + timedelta(days=1))
    assert user.premium_until == NOW + timedelta(days=5)


async def test_blank_phone_is_rejected(session: AsyncSession) -> None:
    user = await make_user(session, 1004, username=None)
    with pytest.raises(DomainError, match="phone_required"):
        await set_phone(session, user, "  ")


def test_typed_hong_kong_number_gets_country_code() -> None:
    assert normalize_phone("9123 4567", typed=True) == "+85291234567"
    assert normalize_phone("9123-4567", typed=True) == "+85291234567"


def test_typed_number_needs_plus_unless_hong_kong_length() -> None:
    assert normalize_phone("+1 464 288 9016", typed=True) == "+14642889016"
    with pytest.raises(DomainError, match="invalid_phone"):
        normalize_phone("14642889016", typed=True)
    with pytest.raises(DomainError, match="invalid_phone"):
        normalize_phone("85291234567", typed=True)


def test_shared_number_gets_leading_plus() -> None:
    assert normalize_phone("85291234567", typed=False) == "+85291234567"
    assert normalize_phone("+14642889016", typed=False) == "+14642889016"


async def test_changing_phone_clears_whatsapp_answer(session: AsyncSession) -> None:
    user = await make_user(session, 1005)
    await set_phone(session, user, "91234567", typed=True)
    await set_whatsapp(session, user, True)
    await set_phone(session, user, "91234567", typed=True)
    assert user.phone_is_whatsapp is True
    await set_phone(session, user, "98765432", typed=True)
    assert user.phone == "+85298765432"
    assert user.phone_is_whatsapp is None


async def test_has_contact_requires_phone_and_whatsapp_answer(session: AsyncSession) -> None:
    user = await make_user(session, 1006, username="karl")
    assert not has_contact(user)
    await set_phone(session, user, "91234567", typed=True)
    assert not has_contact(user)
    await set_whatsapp(session, user, False)
    assert has_contact(user)


async def test_wechat_can_be_skipped_or_saved(session: AsyncSession) -> None:
    user = await make_user(session, 1007)
    await set_wechat(session, user, None)
    assert user.wechat == ""
    await set_wechat(session, user, "  tutorwx  ")
    assert user.wechat == "tutorwx"
    with pytest.raises(DomainError, match="wechat_required"):
        await set_wechat(session, user, "  ")
