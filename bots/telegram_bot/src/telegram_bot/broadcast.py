import logging

from telegram import Bot
from telegram.error import TelegramError

from heytutor_core.models import Case, CaseKind, CaseStatus
from telegram_bot.cards import render_card
from telegram_bot.config import Settings
from telegram_bot.keyboards import match_keyboard

logger = logging.getLogger(__name__)


def channel_for(settings: Settings, case: Case) -> str:
    if case.kind == CaseKind.STUDENT:
        return settings.student_cases_channel_id
    return settings.tutor_cases_channel_id


async def publish_case(bot: Bot, settings: Settings, case: Case) -> tuple[str, int] | None:
    channel_id = channel_for(settings, case)
    if not channel_id or not settings.bot_username or case.is_seed:
        return None
    markup = (
        match_keyboard(settings.bot_username, case.id) if case.status == CaseStatus.OPEN else None
    )
    try:
        message = await bot.send_message(
            chat_id=channel_id,
            text=render_card(case, include_status=case.status != CaseStatus.OPEN),
            reply_markup=markup,
        )
    except TelegramError:
        logger.exception("Failed to publish case %s", case.id)
        return None
    return str(message.chat_id), message.message_id


async def sync_case_post(bot: Bot, settings: Settings, case: Case) -> None:
    if not case.channel_id or case.message_id is None:
        return
    markup = None
    if case.status == CaseStatus.OPEN and settings.bot_username:
        markup = match_keyboard(settings.bot_username, case.id)
    try:
        await bot.edit_message_text(
            chat_id=case.channel_id,
            message_id=case.message_id,
            text=render_card(case, include_status=case.status != CaseStatus.OPEN),
            reply_markup=markup,
        )
    except TelegramError:
        logger.exception("Failed to update post for case %s", case.id)
