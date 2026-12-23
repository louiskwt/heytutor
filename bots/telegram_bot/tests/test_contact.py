from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from heytutor_core.applications import apply_to_case
from heytutor_core.cases import create_case
from heytutor_core.models import Claim, User
from heytutor_core.users import register_user, set_phone, set_wechat, set_whatsapp
from telegram_bot.claims import confirm_claim
from telegram_bot.contact import contact_command, format_contact_block
from telegram_bot.handlers import (
    begin_apply,
    handle_application_action,
    on_callback,
    on_text,
    show_matches,
    start,
    start_form,
)
from telegram_bot.runtime import Runtime
from telegram_bot.texts import APPLICATION_ACCEPTED, ASK_WECHAT, ASK_WHATSAPP, NEED_CONTACT

NOW = datetime(2026, 12, 23, 4, 0, tzinfo=UTC)


class FakeMessage:
    def __init__(self, *, chat_id: int = 1, message_id: int = 10) -> None:
        self.replies: list[str] = []
        self.markups: list[object] = []
        self.chat_id = chat_id
        self.message_id = message_id
        self.text: str | None = None
        self.contact = None

    async def reply_text(self, text: str, reply_markup=None) -> None:
        self.replies.append(text)
        self.markups.append(reply_markup)


class FakeQuery:
    def __init__(self, data: str, message: FakeMessage) -> None:
        self.data = data
        self.message = message
        self.cleared = False

    async def answer(self) -> None:
        return None

    async def edit_message_reply_markup(self, reply_markup=None) -> None:
        self.cleared = reply_markup is None


def _context(runtime: Runtime, args: list[str] | None = None) -> SimpleNamespace:
    from telegram_bot.config import Settings

    settings = Settings(
        tg_bot_token="123:abc",
        admin_ids=[99],
        database_url="sqlite+aiosqlite:///:memory:",
        _env_file=None,
    )
    application = SimpleNamespace(bot_data={"settings": settings, "runtime": runtime})
    bot = AsyncMock()
    bot.send_message = AsyncMock()
    bot.edit_message_reply_markup = AsyncMock()
    return SimpleNamespace(
        application=application,
        args=args or [],
        user_data={},
        bot=bot,
    )


def _update(
    message: FakeMessage,
    user_id: int,
    username: str | None,
    query: FakeQuery | None = None,
) -> SimpleNamespace:
    return SimpleNamespace(
        message=None if query else message,
        effective_user=SimpleNamespace(id=user_id, username=username),
        callback_query=query,
    )


@pytest.fixture
async def runtime(tmp_path) -> Runtime:
    runtime = Runtime(f"sqlite+aiosqlite:///{tmp_path / 'bot.db'}")
    await runtime.create_schema()
    yield runtime
    await runtime.dispose()


async def _complete_contact(
    runtime: Runtime,
    context: SimpleNamespace,
    user_id: int,
    username: str | None,
    *,
    phone: str = "91234567",
    whatsapp: bool = True,
    wechat: str | None = None,
    shared: bool = False,
) -> FakeMessage:
    message = FakeMessage()
    if shared:
        message.contact = SimpleNamespace(user_id=user_id, phone_number=phone)
        from telegram_bot.handlers import contact_received

        await contact_received(_update(message, user_id, username), context)
    else:
        message.text = phone
        await on_text(_update(message, user_id, username), context)
    query_message = FakeMessage()
    answer = "yes" if whatsapp else "no"
    await on_callback(
        _update(
            query_message,
            user_id,
            username,
            FakeQuery(f"contact:whatsapp:{answer}", query_message),
        ),
        context,
    )
    if wechat is None:
        skip_message = FakeMessage()
        await on_callback(
            _update(skip_message, user_id, username, FakeQuery("contact:skip", skip_message)),
            context,
        )
        return skip_message
    wechat_message = FakeMessage()
    wechat_message.text = wechat
    await on_text(_update(wechat_message, user_id, username), context)
    return wechat_message


async def _save_contact(session, telegram_id: int, username: str, phone: str) -> User:
    user = await register_user(session, telegram_id=telegram_id, username=username, now=NOW)
    await set_phone(session, user, phone, typed=True)
    await set_whatsapp(session, user, True)
    await set_wechat(session, user, None)
    return user


def test_contact_block_omits_missing_lines() -> None:
    user = User(telegram_id=1, username="karenlam1222", created_at=NOW)
    user.phone = "+14642889016"
    user.phone_is_whatsapp = True
    user.wechat = "karenwx"
    assert format_contact_block(user) == (
        "Telegram：@karenlam1222\n電話：+14642889016（WhatsApp ✅）\n微信：karenwx"
    )
    user.username = None
    user.phone_is_whatsapp = False
    user.wechat = ""
    assert format_contact_block(user) == "電話：+14642889016"
    user.phone = None
    assert format_contact_block(user) == ""


async def test_start_no_longer_asks_for_contact(runtime: Runtime) -> None:
    message = FakeMessage()
    await start(_update(message, 2001, "karl"), _context(runtime))
    assert NEED_CONTACT not in message.replies
    assert message.replies


async def test_new_case_pauses_and_resumes_after_contact(runtime: Runtime) -> None:
    context = _context(runtime)
    message = FakeMessage()
    await start_form(_update(message, 2002, "karl"), context, "student")
    assert NEED_CONTACT in message.replies
    assert context.user_data.get("form") is None
    finished = await _complete_contact(runtime, context, 2002, "karl", wechat="karlw")
    assert context.user_data.get("form") is not None
    assert any("科目" in reply for reply in finished.replies)


async def test_typed_and_shared_phones_are_saved(runtime: Runtime) -> None:
    context = _context(runtime)
    message = FakeMessage()
    await start_form(_update(message, 2003, "karl"), context, "tutor")
    await _complete_contact(runtime, context, 2003, "karl", phone="9123 4567")
    async with runtime.session_factory() as session:
        from heytutor_core.users import get_user_by_telegram_id

        user = await get_user_by_telegram_id(session, 2003)
        assert user is not None
        assert user.phone == "+85291234567"
        assert user.phone_is_whatsapp is True
        assert user.wechat == ""

    context = _context(runtime)
    message = FakeMessage()
    await start_form(_update(message, 2004, None), context, "student")
    await _complete_contact(
        runtime,
        context,
        2004,
        None,
        phone="85298765432",
        whatsapp=False,
        shared=True,
    )
    async with runtime.session_factory() as session:
        from heytutor_core.users import get_user_by_telegram_id

        user = await get_user_by_telegram_id(session, 2004)
        assert user is not None
        assert user.phone == "+85298765432"
        assert user.phone_is_whatsapp is False


async def test_existing_phone_only_asks_whatsapp_and_wechat(runtime: Runtime) -> None:
    async with runtime.session_factory() as session:
        user = await register_user(session, telegram_id=2005, username="karl", now=NOW)
        await set_phone(session, user, "91234567", typed=True)
        await session.commit()
    context = _context(runtime)
    message = FakeMessage()
    await start_form(_update(message, 2005, "karl"), context, "student")
    assert ASK_WHATSAPP in message.replies
    assert NEED_CONTACT not in message.replies
    query_message = FakeMessage()
    await on_callback(
        _update(
            query_message,
            2005,
            "karl",
            FakeQuery("contact:whatsapp:yes", query_message),
        ),
        context,
    )
    assert ASK_WECHAT in query_message.replies


async def test_apply_pauses_until_contact_is_saved(runtime: Runtime) -> None:
    async with runtime.session_factory() as session:
        student = await _save_contact(session, 2101, "student", "91111111")
        tutor = await register_user(session, telegram_id=2102, username="tutor", now=NOW)
        from helpers import student_input, tutor_input

        student_case = await create_case(session, student, student_input(), NOW)
        await create_case(session, tutor, tutor_input(), NOW)
        await session.commit()
        target_id = student_case.id
    context = _context(runtime)
    message = FakeMessage()
    await begin_apply(_update(message, 2102, "tutor"), context, target_id)
    assert NEED_CONTACT in message.replies
    finished = await _complete_contact(runtime, context, 2102, "tutor")
    assert any("已送出申請" in reply for reply in finished.replies)


async def test_accept_pauses_then_sends_one_contact_message_each_side(
    runtime: Runtime,
) -> None:
    async with runtime.session_factory() as session:
        student = await register_user(session, telegram_id=2201, username="student", now=NOW)
        tutor = await _save_contact(session, 2202, "tutor", "91234567")
        from helpers import student_input, tutor_input

        student_case = await create_case(session, student, student_input(), NOW)
        tutor_case = await create_case(session, tutor, tutor_input(), NOW)
        result = await apply_to_case(
            session,
            applicant=tutor,
            applicant_case=tutor_case,
            target_case=student_case,
            now=NOW,
        )
        await session.commit()
        application_id = result.application.id
    context = _context(runtime)
    message = FakeMessage()
    query = FakeQuery(f"app:accept:{application_id}", message)
    await handle_application_action(_update(message, 2201, "student", query), context, query.data)
    assert NEED_CONTACT in message.replies
    context.bot.send_message.assert_not_called()
    await _complete_contact(runtime, context, 2201, "student", wechat="studentwx")
    texts_sent = [call.kwargs["text"] for call in context.bot.send_message.call_args_list]
    assert len(texts_sent) == 2
    assert all(item.startswith(APPLICATION_ACCEPTED) for item in texts_sent)
    assert any("Telegram：@tutor" in item and "電話：+85291234567" in item for item in texts_sent)
    assert any("微信：studentwx" in item for item in texts_sent)
    assert APPLICATION_ACCEPTED not in message.replies
    context.bot.edit_message_reply_markup.assert_called()


async def test_claim_pauses_until_contact_is_saved(runtime: Runtime) -> None:
    async with runtime.session_factory() as session:
        from helpers import student_input
        from heytutor_core.models import Case, CaseStatus, CaseSubject

        case = Case(
            owner_id=None,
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
            languages="粵語",
            status=CaseStatus.HIDDEN,
            created_at=NOW,
            updated_at=NOW,
        )
        session.add(case)
        await session.flush()
        session.add(CaseSubject(case_id=case.id, subject="英文", position=0))
        session.add(
            Claim(
                token="claim-token",
                case_id=case.id,
                expires_at=NOW + timedelta(days=7),
                source_key="src-1",
                payload="{}",
            )
        )
        await session.commit()
        _ = student_input
    context = _context(runtime)
    context.user_data["claim_token"] = "claim-token"
    message = FakeMessage()
    query = FakeQuery("form:confirm", message)
    await confirm_claim(_update(message, 2301, "claimer", query), context)
    assert NEED_CONTACT in message.replies
    finished = await _complete_contact(runtime, context, 2301, "claimer")
    assert any("資料已確認並刊登" in reply for reply in finished.replies)


async def test_contact_command_shows_saved_details(runtime: Runtime) -> None:
    async with runtime.session_factory() as session:
        user = await _save_contact(session, 2401, "karl", "91234567")
        await set_wechat(session, user, "karlw")
        await session.commit()
    message = FakeMessage()
    await contact_command(_update(message, 2401, "karl"), _context(runtime))
    assert any("Telegram：@karl" in reply and "微信：karlw" in reply for reply in message.replies)
    assert NEED_CONTACT in message.replies


async def test_matches_show_contact_block(runtime: Runtime) -> None:
    async with runtime.session_factory() as session:
        student = await _save_contact(session, 2501, "student", "91111111")
        tutor = await _save_contact(session, 2502, "tutor", "92222222")
        await set_wechat(session, tutor, "tutorwx")
        from helpers import student_input, tutor_input

        student_case = await create_case(session, student, student_input(), NOW)
        tutor_case = await create_case(session, tutor, tutor_input(), NOW)
        result = await apply_to_case(
            session,
            applicant=tutor,
            applicant_case=tutor_case,
            target_case=student_case,
            now=NOW,
        )
        from heytutor_core.applications import accept_application

        await accept_application(session, application=result.application, actor=student, now=NOW)
        await session.commit()
    message = FakeMessage()
    await show_matches(_update(message, 2501, "student"), _context(runtime))
    assert any(
        "Telegram：@tutor" in reply and "微信：tutorwx" in reply for reply in message.replies
    )
