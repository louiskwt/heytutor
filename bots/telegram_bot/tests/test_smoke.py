from telegram_bot.app import build_application
from telegram_bot.config import Settings


def test_build_application_registers_start() -> None:
    settings = Settings(
        tg_bot_token="123:abc",
        admin_ids=[1],
        database_url="sqlite+aiosqlite:///:memory:",
        _env_file=None,
    )
    application = build_application(settings)
    assert application.handlers
