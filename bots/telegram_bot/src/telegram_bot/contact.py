from telegram import Update
from telegram.ext import ContextTypes

from heytutor_core.errors import DomainError
from heytutor_core.models import User
from heytutor_core.users import has_contact, set_phone, set_wechat, set_whatsapp
from telegram_bot import texts
from telegram_bot.handlers import _load_user, _runtime, error_text
from telegram_bot.keyboards import (
    contact_keyboard,
    contact_remove_keyboard,
    contact_skip_keyboard,
    contact_yes_no_keyboard,
)
from telegram_bot.runtime import utcnow

CONTACT_KEY = "contact"


def format_contact_block(user: User | None) -> str:
    if user is None:
        return ""
    lines: list[str] = []
    if user.username:
        lines.append(texts.CONTACT_TELEGRAM.format(handle=user.username))
    if user.phone:
        phone = user.phone if user.phone.startswith("+") else f"+{user.phone}"
        if user.phone_is_whatsapp:
            lines.append(texts.CONTACT_PHONE_WHATSAPP.format(phone=phone))
        else:
            lines.append(texts.CONTACT_PHONE.format(phone=phone))
    if user.wechat:
        lines.append(texts.CONTACT_WECHAT.format(wechat=user.wechat))
    return "\n".join(lines)


def reply_message(update: Update):
    if update.message is not None:
        return update.message
    if update.callback_query is not None:
        return update.callback_query.message
    return None


async def ensure_contact(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE,
    resume: dict,
) -> bool:
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        await session.commit()
    if user is None or user.is_banned:
        return False
    if has_contact(user):
        return True
    context.user_data[CONTACT_KEY] = {"resume": resume, "editing": False}
    message = reply_message(update)
    if message is None:
        return False
    await prompt_next_step(update, user, context)
    return False


async def contact_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.message is None:
        return
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        await session.commit()
    if user is None:
        return
    if user.is_banned:
        await update.message.reply_text(texts.BANNED)
        return
    block = format_contact_block(user) or texts.CONTACT_NONE
    await update.message.reply_text(f"{texts.CONTACT_CURRENT}\n{block}")
    context.user_data[CONTACT_KEY] = {
        "resume": {"action": "contact"},
        "editing": True,
        "step": "phone",
    }
    await update.message.reply_text(texts.NEED_CONTACT, reply_markup=contact_keyboard())


async def handle_contact_callback(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    if query is None or query.data is None or query.message is None:
        return
    state = context.user_data.get(CONTACT_KEY)
    if state is None:
        await query.message.reply_text(texts.CONTACT_CANCELLED)
        return
    data = query.data
    if data == "contact:cancel":
        context.user_data.pop(CONTACT_KEY, None)
        await query.message.reply_text(
            texts.CONTACT_CANCELLED, reply_markup=contact_remove_keyboard()
        )
        return
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        if user is None:
            return
        try:
            if data in {"contact:whatsapp:yes", "contact:whatsapp:no"}:
                if state.get("step") != "whatsapp":
                    await session.commit()
                    return
                await set_whatsapp(session, user, data.endswith(":yes"))
            elif data == "contact:skip":
                if state.get("step") != "wechat":
                    await session.commit()
                    return
                await set_wechat(session, user, None)
            else:
                await session.commit()
                return
        except DomainError as exc:
            await session.rollback()
            await query.message.reply_text(error_text(exc.code))
            return
        await session.commit()
        await session.refresh(user)
    if data == "contact:skip":
        await finish_contact(update, context)
        return
    await prompt_next_step(update, user, context)


async def handle_contact_text(update: Update, context: ContextTypes.DEFAULT_TYPE) -> bool:
    if update.message is None or update.message.text is None:
        return False
    state = context.user_data.get(CONTACT_KEY)
    if state is None:
        return False
    text = update.message.text.strip()
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        if user is None:
            return True
        try:
            if state.get("step") == "phone":
                await set_phone(session, user, text, typed=True)
            elif state.get("step") == "wechat":
                await set_wechat(session, user, text)
            else:
                await session.commit()
                return True
        except DomainError as exc:
            await session.rollback()
            await update.message.reply_text(error_text(exc.code))
            return True
        await session.commit()
        await session.refresh(user)
    if state.get("step") == "wechat":
        await finish_contact(update, context)
        return True
    await update.message.reply_text(texts.CONTACT_SAVED, reply_markup=contact_remove_keyboard())
    await prompt_next_step(update, user, context)
    return True


async def handle_contact_share(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.message is None or update.message.contact is None or update.effective_user is None:
        return
    contact = update.message.contact
    if contact.user_id != update.effective_user.id:
        await update.message.reply_text(texts.CONTACT_WRONG_USER)
        return
    if context.user_data.get(CONTACT_KEY) is None:
        context.user_data[CONTACT_KEY] = {
            "resume": {"action": "contact"},
            "editing": False,
            "step": "phone",
        }
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        if user is None:
            return
        try:
            await set_phone(session, user, contact.phone_number, typed=False)
        except DomainError as exc:
            await session.rollback()
            await update.message.reply_text(error_text(exc.code))
            return
        await session.commit()
        await session.refresh(user)
    await update.message.reply_text(texts.CONTACT_SAVED, reply_markup=contact_remove_keyboard())
    await prompt_next_step(update, user, context)


async def prompt_next_step(
    update: Update,
    user: User,
    context: ContextTypes.DEFAULT_TYPE,
) -> None:
    state = context.user_data.get(CONTACT_KEY)
    message = reply_message(update)
    if state is None or message is None:
        return
    if not user.phone:
        state["step"] = "phone"
        await message.reply_text(texts.NEED_CONTACT, reply_markup=contact_keyboard())
        return
    if user.phone_is_whatsapp is None or (state.get("editing") and state.get("step") == "phone"):
        state["step"] = "whatsapp"
        await message.reply_text(texts.ASK_WHATSAPP, reply_markup=contact_yes_no_keyboard())
        return
    if user.wechat is None or (state.get("editing") and not state.get("asked_wechat")):
        state["step"] = "wechat"
        state["asked_wechat"] = True
        await message.reply_text(texts.ASK_WECHAT, reply_markup=contact_skip_keyboard())
        return
    await finish_contact(update, context)


async def finish_contact(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    message = reply_message(update)
    if message is None:
        return
    resume = (context.user_data.pop(CONTACT_KEY, None) or {}).get("resume") or {}
    await message.reply_text(texts.CONTACT_SAVED, reply_markup=contact_remove_keyboard())
    await resume_action(update, context, resume)


async def resume_action(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE,
    resume: dict,
) -> None:
    action = resume.get("action")
    if action in {None, "contact"}:
        return
    from telegram_bot import handlers

    if action == "form":
        await handlers.start_form(update, context, resume["kind"])
        return
    if action == "apply":
        await handlers.begin_apply(update, context, int(resume["target_id"]))
        return
    if action == "apply_submit":
        await handlers.submit_apply(
            update,
            context,
            int(resume["own_id"]),
            int(resume["target_id"]),
        )
        return
    if action == "accept":
        await handlers.resume_accept(update, context, resume)
        return
    if action == "claim":
        from telegram_bot.claims import confirm_claim

        await confirm_claim(update, context)
