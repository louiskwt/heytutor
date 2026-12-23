from sqlalchemy import select
from telegram import Update
from telegram.ext import ContextTypes

from heytutor_core.cases import get_case, mark_posted
from heytutor_core.errors import DomainError
from heytutor_core.importer import claim_profile
from heytutor_core.models import Claim
from telegram_bot import texts
from telegram_bot.broadcast import publish_case
from telegram_bot.cards import render_card
from telegram_bot.handlers import _load_user, _runtime, _settings, error_text
from telegram_bot.keyboards import preview_keyboard
from telegram_bot.runtime import utcnow


async def open_claim(update: Update, context: ContextTypes.DEFAULT_TYPE, token: str) -> None:
    if update.message is None:
        return
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        claim = await session.scalar(select(Claim).where(Claim.token == token))
        if user is None or claim is None or claim.claimed_at is not None or claim.expires_at <= now:
            await session.commit()
            await update.message.reply_text(texts.CLAIM_USED)
            return
        case = await get_case(session, claim.case_id)
        await session.commit()
    if case is None:
        await update.message.reply_text(texts.CLAIM_USED)
        return
    context.user_data["claim_token"] = token
    await update.message.reply_text(texts.CLAIM_PROMPT)
    await update.message.reply_text(render_card(case), reply_markup=preview_keyboard())


async def confirm_claim(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    message = update.message or (update.callback_query.message if update.callback_query else None)
    if message is None:
        return
    token = context.user_data.get("claim_token")
    if not token:
        await message.reply_text(texts.CLAIM_USED)
        return
    from telegram_bot.contact import ensure_contact

    if not await ensure_contact(update, context, {"action": "claim"}):
        return
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        if user is None:
            return
        try:
            case = await claim_profile(session, token=token, user_id=user.id, now=now)
        except DomainError as exc:
            await session.rollback()
            reply = texts.CLAIM_USED if exc.code == "claim_unavailable" else error_text(exc.code)
            await message.reply_text(reply)
            return
        loaded = await get_case(session, case.id)
        posted = await publish_case(context.bot, _settings(context), loaded) if loaded else None
        if loaded and posted:
            await mark_posted(session, loaded, channel_id=posted[0], message_id=posted[1])
        await session.commit()
        card = render_card(loaded) if loaded else ""
    context.user_data.pop("claim_token", None)
    await message.reply_text(texts.CLAIM_DONE)
    if card:
        await message.reply_text(card)
