import logging

from telegram import Bot, BotCommand, BotCommandScopeChat
from telegram.error import TelegramError

logger = logging.getLogger(__name__)

USER_COMMANDS = [
    BotCommand("start", "開始使用"),
    BotCommand("contact", "聯絡方法"),
    BotCommand("newcase", "最新個案"),
    BotCommand("applications", "申請記錄"),
    BotCommand("matches", "個案配對"),
]

ADMIN_COMMANDS = [
    BotCommand("grant_premium", "升級用户"),
    BotCommand("hide", "屏蔽個案"),
    BotCommand("unhide", "取消屏蔽"),
    BotCommand("takedown", "個案下架"),
    BotCommand("ban", "封鎖用户"),
]


async def sync_command_menu(bot: Bot, user_id: int, *, is_admin: bool) -> None:
    """Show admins every command; everyone else falls back to the default menu."""
    scope = BotCommandScopeChat(chat_id=user_id)
    try:
        if is_admin:
            await bot.set_my_commands(USER_COMMANDS + ADMIN_COMMANDS, scope=scope)
        else:
            await bot.delete_my_commands(scope=scope)
    except TelegramError:
        logger.warning("Could not update command menu for %s", user_id, exc_info=True)
