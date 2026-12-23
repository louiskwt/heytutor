import logging

from telegram.ext import (
    Application,
    CallbackQueryHandler,
    CommandHandler,
    MessageHandler,
    filters,
)

from telegram_bot.admin import (
    ban_command,
    grant_premium_command,
    hide_command,
    takedown_command,
    unhide_command,
)
from telegram_bot.commands import USER_COMMANDS, sync_command_menu
from telegram_bot.config import Settings, get_settings
from telegram_bot.contact import contact_command
from telegram_bot.handlers import (
    applications_command,
    contact_received,
    matches_command,
    my_cases_command,
    new_case_command,
    on_callback,
    on_error,
    on_text,
    start,
)
from telegram_bot.jobs import schedule_jobs
from telegram_bot.runtime import Runtime

logger = logging.getLogger(__name__)


def build_application(settings: Settings | None = None) -> Application:
    settings = settings or get_settings()
    application = Application.builder().token(settings.tg_bot_token).build()
    runtime = Runtime(settings.database_url)
    application.bot_data["settings"] = settings
    application.bot_data["runtime"] = runtime
    application.add_handler(CommandHandler("start", start))
    application.add_handler(CommandHandler("contact", contact_command))
    application.add_handler(CommandHandler("newcase", new_case_command))
    application.add_handler(CommandHandler("mycases", my_cases_command))
    application.add_handler(CommandHandler("applications", applications_command))
    application.add_handler(CommandHandler("matches", matches_command))
    application.add_handler(CommandHandler("grant_premium", grant_premium_command))
    application.add_handler(CommandHandler("hide", hide_command))
    application.add_handler(CommandHandler("unhide", unhide_command))
    application.add_handler(CommandHandler("takedown", takedown_command))
    application.add_handler(CommandHandler("ban", ban_command))
    application.add_handler(MessageHandler(filters.CONTACT, contact_received))
    application.add_handler(CallbackQueryHandler(on_callback))
    application.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, on_text))
    application.add_error_handler(on_error)
    schedule_jobs(application)
    return application


async def _post_init(application: Application) -> None:
    settings: Settings = application.bot_data["settings"]
    runtime: Runtime = application.bot_data["runtime"]
    await application.bot.set_my_commands(USER_COMMANDS)
    for admin_id in settings.admin_ids:
        await sync_command_menu(application.bot, admin_id, is_admin=True)
    await runtime.create_schema()


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    application = build_application()
    application.post_init = _post_init
    application.run_polling()
