from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from telegram import BotCommandScopeChat
from telegram.error import BadRequest

from telegram_bot.admin import grant_premium_command
from telegram_bot.commands import ADMIN_COMMANDS, USER_COMMANDS
from telegram_bot.config import Settings
from telegram_bot.handlers import start
from telegram_bot.runtime import Runtime


class FakeMessage:
    def __init__(self) -> None:
        self.replies: list[str] = []

    async def reply_text(self, text: str, reply_markup=None) -> None:
        self.replies.append(text)


def _context(runtime: Runtime, args: list[str] | None = None) -> SimpleNamespace:
    settings = Settings(
        tg_bot_token="123:abc",
        admin_ids=[99],
        database_url="sqlite+aiosqlite:///:memory:",
        _env_file=None,
    )
    application = SimpleNamespace(bot_data={"settings": settings, "runtime": runtime})
    return SimpleNamespace(
        application=application,
        args=args or [],
        user_data={},
        bot=AsyncMock(),
    )


@pytest.fixture
async def runtime(tmp_path) -> Runtime:
    runtime = Runtime(f"sqlite+aiosqlite:///{tmp_path / 'bot.db'}")
    await runtime.create_schema()
    yield runtime
    await runtime.dispose()


async def test_start_registers_and_shows_menu(runtime: Runtime) -> None:
    message = FakeMessage()
    update = SimpleNamespace(
        message=message,
        effective_user=SimpleNamespace(id=12345678901, username="karl"),
        callback_query=None,
    )
    await start(update, _context(runtime))
    assert message.replies


async def test_unknown_deep_link(runtime: Runtime) -> None:
    message = FakeMessage()
    update = SimpleNamespace(
        message=message,
        effective_user=SimpleNamespace(id=12345678902, username="karl"),
        callback_query=None,
    )
    await start(update, _context(runtime, ["nope"]))
    assert any("連結" in reply for reply in message.replies)


def _start_update(user_id: int) -> SimpleNamespace:
    return SimpleNamespace(
        message=FakeMessage(),
        effective_user=SimpleNamespace(id=user_id, username="karl"),
        callback_query=None,
    )


async def test_start_gives_admin_every_command(runtime: Runtime) -> None:
    context = _context(runtime)
    await start(_start_update(99), context)
    context.bot.set_my_commands.assert_awaited_once_with(
        USER_COMMANDS + ADMIN_COMMANDS, scope=BotCommandScopeChat(chat_id=99)
    )
    context.bot.delete_my_commands.assert_not_awaited()


async def test_start_resets_menu_for_non_admin(runtime: Runtime) -> None:
    context = _context(runtime)
    await start(_start_update(1), context)
    context.bot.delete_my_commands.assert_awaited_once_with(scope=BotCommandScopeChat(chat_id=1))
    context.bot.set_my_commands.assert_not_awaited()


async def test_start_replies_when_menu_update_fails(runtime: Runtime) -> None:
    context = _context(runtime)
    context.bot.set_my_commands.side_effect = BadRequest("Chat not found")
    update = _start_update(99)
    await start(update, context)
    assert update.message.replies


async def test_non_admin_cannot_grant_premium(runtime: Runtime) -> None:
    message = FakeMessage()
    update = SimpleNamespace(
        message=message,
        effective_user=SimpleNamespace(id=1, username="user"),
        callback_query=None,
    )
    context = _context(runtime, ["2", "7"])
    await grant_premium_command(update, context)
    assert message.replies == ["此指令只限管理員。"]
