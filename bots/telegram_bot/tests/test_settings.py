import pytest
from pydantic import ValidationError
from pydantic_settings import SettingsError

from telegram_bot.config import Settings


def test_settings_load_required_values(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TG_BOT_TOKEN", "123:abc")
    monkeypatch.setenv("ADMIN_IDS", "111, 222")
    settings = Settings(_env_file=None)
    assert settings.tg_bot_token == "123:abc"
    assert settings.admin_ids == [111, 222]
    assert settings.database_url.startswith("sqlite+aiosqlite:///")


def test_missing_token_is_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("TG_BOT_TOKEN", raising=False)
    monkeypatch.setenv("ADMIN_IDS", "111")
    with pytest.raises(ValidationError):
        Settings(_env_file=None)


def test_blank_admin_ids_are_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TG_BOT_TOKEN", "123:abc")
    monkeypatch.setenv("ADMIN_IDS", "   ")
    with pytest.raises((ValidationError, SettingsError), match="ADMIN_IDS"):
        Settings(_env_file=None)


def test_malformed_admin_ids_are_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TG_BOT_TOKEN", "123:abc")
    monkeypatch.setenv("ADMIN_IDS", "111,abc")
    with pytest.raises((ValidationError, SettingsError), match="ADMIN_IDS"):
        Settings(_env_file=None)


def test_bracketed_admin_ids_are_accepted(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TG_BOT_TOKEN", "123:abc")
    monkeypatch.setenv("ADMIN_IDS", "[111, 222]")
    settings = Settings(_env_file=None)
    assert settings.admin_ids == [111, 222]


def test_blank_admin_id_entry_is_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TG_BOT_TOKEN", "123:abc")
    monkeypatch.setenv("ADMIN_IDS", "111,,222")
    with pytest.raises((ValidationError, SettingsError), match="blank"):
        Settings(_env_file=None)
