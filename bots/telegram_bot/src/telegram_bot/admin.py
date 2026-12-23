import contextlib

from telegram import Update
from telegram.ext import ContextTypes

from heytutor_core.cases import get_case, hide_case, remove_case, restore_case
from heytutor_core.errors import DomainError
from heytutor_core.models import HiddenReason, User
from heytutor_core.users import ban_user, get_user_by_telegram_id, grant_premium
from telegram_bot import texts
from telegram_bot.broadcast import sync_case_post
from telegram_bot.handlers import _load_user, _runtime, _settings, error_text
from telegram_bot.runtime import utcnow


def _is_admin(update: Update, context: ContextTypes.DEFAULT_TYPE) -> bool:
    user = update.effective_user
    return user is not None and user.id in _settings(context).admin_ids


async def grant_premium_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.message is None:
        return
    if not _is_admin(update, context):
        await update.message.reply_text(texts.ADMIN_ONLY)
        return
    if len(context.args) != 2 or not context.args[0].isdigit() or not context.args[1].isdigit():
        await update.message.reply_text(texts.ADMIN_USAGE)
        return
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        target = await get_user_by_telegram_id(session, int(context.args[0]))
        if target is None:
            await update.message.reply_text(texts.UNKNOWN_LINK)
            return
        try:
            await grant_premium(session, target, days=int(context.args[1]), now=now)
        except DomainError as exc:
            await update.message.reply_text(error_text(exc.code))
            return
        await session.commit()
    await update.message.reply_text(texts.PREMIUM_GRANTED)


async def hide_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await _moderate(update, context, action="hide")


async def unhide_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await _moderate(update, context, action="unhide")


async def takedown_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await _moderate(update, context, action="takedown")


async def ban_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.message is None:
        return
    if not _is_admin(update, context):
        await update.message.reply_text(texts.ADMIN_ONLY)
        return
    if len(context.args) != 1 or not context.args[0].isdigit():
        await update.message.reply_text(texts.ADMIN_USAGE)
        return
    async with _runtime(context).session_factory() as session:
        target = await get_user_by_telegram_id(session, int(context.args[0]))
        if target is None:
            await update.message.reply_text(texts.UNKNOWN_LINK)
            return
        await ban_user(session, target)
        await session.commit()
    await update.message.reply_text(texts.USER_BANNED)


async def _moderate(update: Update, context: ContextTypes.DEFAULT_TYPE, *, action: str) -> None:
    if update.message is None:
        return
    if not _is_admin(update, context):
        await update.message.reply_text(texts.ADMIN_ONLY)
        return
    if not context.args or not context.args[0].isdigit():
        await update.message.reply_text(texts.ADMIN_USAGE)
        return
    reason = " ".join(context.args[1:]).strip()
    if action != "unhide" and not reason:
        await update.message.reply_text(texts.ERROR_CODES["reason_required"])
        return
    now = utcnow()
    settings = _settings(context)
    async with _runtime(context).session_factory() as session:
        await _load_user(session, update, now)
        case = await get_case(session, int(context.args[0]))
        if case is None:
            await session.commit()
            await update.message.reply_text(texts.UNKNOWN_LINK)
            return
        try:
            if action == "hide":
                await hide_case(session, case, reason=HiddenReason.ADMIN, now=now, note=reason)
                reply = texts.CASE_HIDDEN
                notice = texts.HIDDEN_BY_ADMIN.format(reason=reason)
            elif action == "unhide":
                await restore_case(session, case, now=now, as_admin=True)
                reply = texts.CASE_RESTORED
                notice = texts.CASE_RESTORED
            else:
                await remove_case(session, case, now=now, note=reason)
                reply = texts.CASE_TAKEN_DOWN
                notice = texts.REMOVED_BY_ADMIN.format(reason=reason)
        except DomainError as exc:
            await session.rollback()
            await update.message.reply_text(error_text(exc.code))
            return
        owner = await session.get(User, case.owner_id) if case.owner_id else None
        await session.commit()
        await sync_case_post(context.bot, settings, case)
    await update.message.reply_text(reply)
    if owner is not None:
        with contextlib.suppress(Exception):
            await context.bot.send_message(chat_id=owner.telegram_id, text=notice)
