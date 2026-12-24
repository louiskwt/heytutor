import logging
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession
from telegram import Update
from telegram.ext import ContextTypes

from heytutor_core.applications import (
    accept_application,
    apply_to_case,
    decline_application,
    effective_status,
    list_applications_for_user,
    list_matches_for_user,
    withdraw_application,
)
from heytutor_core.cases import (
    CaseInput,
    SubjectInput,
    close_case,
    create_case,
    get_case,
    hide_case,
    list_open_cases,
    list_user_cases,
    mark_posted,
    restore_case,
)
from heytutor_core.choices import AREAS, EDUCATIONS, GENDERS, GRADES, LANGUAGES, MODES, SUBJECTS
from heytutor_core.errors import DomainError
from heytutor_core.models import ApplicationStatus, CaseKind, CaseStatus, HiddenReason, User
from heytutor_core.users import (
    get_user_by_telegram_id,
    is_premium,
    register_user,
    touch_activity,
)
from telegram_bot import texts
from telegram_bot.broadcast import publish_case, sync_case_post
from telegram_bot.cards import render_card
from telegram_bot.commands import sync_command_menu
from telegram_bot.config import Settings
from telegram_bot.keyboards import (
    application_keyboard,
    case_actions,
    choice_keyboard,
    match_keyboard,
    menu_keyboard,
    multi_keyboard,
    preview_keyboard,
    role_keyboard,
    skip_keyboard,
    yes_no_keyboard,
)
from telegram_bot.runtime import Runtime, utcnow

logger = logging.getLogger(__name__)


def _settings(context: ContextTypes.DEFAULT_TYPE) -> Settings:
    return context.application.bot_data["settings"]


def _runtime(context: ContextTypes.DEFAULT_TYPE) -> Runtime:
    return context.application.bot_data["runtime"]


def error_text(code: str) -> str:
    return texts.ERROR_CODES.get(code, texts.ERROR_GENERIC)


async def _load_user(session: AsyncSession, update: Update, now: datetime) -> User | None:
    tg_user = update.effective_user
    if tg_user is None:
        return None
    user = await register_user(
        session,
        telegram_id=tg_user.id,
        username=tg_user.username,
        now=now,
    )
    await touch_activity(session, user, now)
    return user


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.message is None or update.effective_user is None:
        return
    user_id = update.effective_user.id
    await sync_command_menu(context.bot, user_id, is_admin=user_id in _settings(context).admin_ids)
    now = utcnow()
    runtime = _runtime(context)
    async with runtime.session_factory() as session:
        user = await _load_user(session, update, now)
        if user is None:
            return
        if user.is_banned:
            await session.commit()
            await update.message.reply_text(texts.BANNED)
            return
        payload = context.args[0] if context.args else ""
        await session.commit()
    await _route_start(update, context, payload)


async def contact_received(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    from telegram_bot.contact import handle_contact_share

    await handle_contact_share(update, context)


async def _route_start(update: Update, context: ContextTypes.DEFAULT_TYPE, payload: str) -> None:
    message = update.message
    if message is None:
        return
    if payload.startswith("case_"):
        await open_case_link(update, context, payload.removeprefix("case_"))
        return
    if payload.startswith("claim_"):
        from telegram_bot.claims import open_claim

        await open_claim(update, context, payload.removeprefix("claim_"))
        return
    if payload:
        await message.reply_text(texts.UNKNOWN_LINK)
        return
    await message.reply_text(texts.START_BACK, reply_markup=menu_keyboard())


async def open_case_link(update: Update, context: ContextTypes.DEFAULT_TYPE, raw_id: str) -> None:
    message = update.message
    if message is None or not raw_id.isdigit():
        if message is not None:
            await message.reply_text(texts.UNKNOWN_LINK)
        return
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        case = await get_case(session, int(raw_id))
        await session.commit()
    if user is None or case is None or case.status != CaseStatus.OPEN:
        await message.reply_text(texts.ERROR_CODES["case_unavailable"])
        return
    await message.reply_text(render_card(case))
    await begin_apply(update, context, case.id)


async def begin_apply(update: Update, context: ContextTypes.DEFAULT_TYPE, target_id: int) -> None:
    message = update.message or (update.callback_query.message if update.callback_query else None)
    if message is None or update.effective_user is None:
        return
    from telegram_bot.contact import ensure_contact

    if not await ensure_contact(update, context, {"action": "apply", "target_id": target_id}):
        return
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        target = await get_case(session, target_id)
        if user is None or target is None:
            await session.commit()
            await message.reply_text(texts.UNKNOWN_LINK)
            return
        own_kind = CaseKind.TUTOR if target.kind == CaseKind.STUDENT else CaseKind.STUDENT
        own_cases = await list_open_cases(session, user.id, own_kind)
        await session.commit()
    if not own_cases:
        context.user_data["after_form_apply"] = target_id
        await message.reply_text(texts.NEED_OWN_CASE)
        await start_form(update, context, own_kind)
        return
    if len(own_cases) == 1:
        await submit_apply(update, context, own_cases[0].id, target_id)
        return
    from telegram import InlineKeyboardButton, InlineKeyboardMarkup

    rows = [
        [
            InlineKeyboardButton(
                render_card(item).splitlines()[0],
                callback_data=f"apply:{item.id}:{target_id}",
            )
        ]
        for item in own_cases
    ]
    await message.reply_text(texts.CHOOSE_OWN_CASE, reply_markup=InlineKeyboardMarkup(rows))


async def submit_apply(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE,
    applicant_case_id: int,
    target_id: int,
) -> None:
    message = update.message or (update.callback_query.message if update.callback_query else None)
    if message is None:
        return
    from telegram_bot.contact import ensure_contact

    if not await ensure_contact(
        update,
        context,
        {"action": "apply_submit", "own_id": applicant_case_id, "target_id": target_id},
    ):
        return
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        applicant_case = await get_case(session, applicant_case_id)
        target = await get_case(session, target_id)
        if user is None or applicant_case is None or target is None:
            await session.commit()
            await message.reply_text(texts.UNKNOWN_LINK)
            return
        try:
            result = await apply_to_case(
                session,
                applicant=user,
                applicant_case=applicant_case,
                target_case=target,
                now=now,
            )
        except DomainError as exc:
            await session.rollback()
            await message.reply_text(error_text(exc.code))
            return
        recipient = await session.get(User, result.application.recipient_user_id)
        await session.commit()
        application_id = result.application.id
        reverse = result.reverse is not None
        recipient_telegram = recipient.telegram_id if recipient else None
        notice = render_card(applicant_case)
    if reverse:
        await message.reply_text(texts.REVERSE_PENDING)
        return
    await message.reply_text(texts.APPLY_SENT)
    if recipient_telegram is not None:
        try:
            await context.bot.send_message(
                chat_id=recipient_telegram,
                text=f"{texts.APPLICATION_NOTICE}\n\n{notice}",
                reply_markup=application_keyboard(application_id),
            )
        except Exception:
            logger.exception("Could not notify recipient")


async def on_callback(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    if query is None or query.data is None:
        return
    await query.answer()
    data = query.data
    if data.startswith("role:"):
        await start_form(update, context, data.split(":", 1)[1])
        return
    if data == "menu:new":
        if query.message:
            await query.message.reply_text(texts.START_NEW, reply_markup=role_keyboard())
        return
    if data == "menu:cases":
        await show_my_cases(update, context)
        return
    if data == "menu:apps":
        await show_applications(update, context)
        return
    if data == "menu:matches":
        await show_matches(update, context)
        return
    if data.startswith("contact:"):
        from telegram_bot.contact import handle_contact_callback

        await handle_contact_callback(update, context)
        return
    if data.startswith("form:") or data.split(":", 1)[0] in {
        "subject",
        "grade",
        "teachmin",
        "teachmax",
        "education",
        "gender",
        "mode",
        "area",
        "language",
        "novideo",
        "trial",
    }:
        await handle_form_callback(update, context)
        return
    if data.startswith("apply:"):
        _, own_id, target_id = data.split(":")
        await submit_apply(update, context, int(own_id), int(target_id))
        return
    if data.startswith("app:"):
        await handle_application_action(update, context, data)
        return
    if data.startswith("case:"):
        await handle_case_action(update, context, data)


async def start_form(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE,
    kind: str,
    *,
    require_contact: bool = True,
) -> None:
    message = update.message or (update.callback_query.message if update.callback_query else None)
    if message is None:
        return
    if require_contact:
        from telegram_bot.contact import ensure_contact

        if not await ensure_contact(update, context, {"action": "form", "kind": kind}):
            return
    context.user_data["form"] = {
        "kind": kind,
        "subjects": [],
        "languages": [],
        "modes": [],
        "areas": [],
        "step": "subjects",
    }
    await message.reply_text(
        texts.ASK_SUBJECTS,
        reply_markup=multi_keyboard("subject", SUBJECTS, []),
    )


async def handle_form_callback(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    if query is None or query.data is None or query.message is None:
        return
    data = query.data
    if data == "form:cancel":
        context.user_data.pop("form", None)
        context.user_data.pop("claim_token", None)
        await query.message.reply_text(texts.FORM_CANCELLED)
        return
    if data == "form:confirm" and context.user_data.get("claim_token"):
        from telegram_bot.claims import confirm_claim

        await confirm_claim(update, context)
        return
    form = context.user_data.get("form")
    if form is None:
        await query.message.reply_text(texts.FORM_CANCELLED)
        return
    if data.startswith("subject:"):
        value = data.split(":", 1)[1]
        if value == "done":
            if not form["subjects"]:
                await query.message.reply_text(texts.ERROR_CODES["no_subjects"])
                return
            form["step"] = "subject_note"
            form["note_index"] = 0
            await query.message.reply_text(texts.ASK_SUBJECT_NOTE, reply_markup=skip_keyboard())
            return
        if value in form["subjects"]:
            form["subjects"].remove(value)
        else:
            form["subjects"].append(value)
        await query.edit_message_reply_markup(
            reply_markup=multi_keyboard("subject", SUBJECTS, form["subjects"])
        )
        return
    if data == "form:skip" and form.get("step") == "subject_note":
        await _advance_subject_note(query.message, form, None)
        return
    if data.startswith("grade:"):
        form["grade"] = data.split(":", 1)[1]
        await _ask_gender(query.message, form)
        return
    if data.startswith("teachmin:"):
        form["teach_grade_min"] = data.split(":", 1)[1]
        form["step"] = "teachmax"
        await query.message.reply_text(
            texts.ASK_TEACH_MAX, reply_markup=choice_keyboard("teachmax", GRADES)
        )
        return
    if data.startswith("teachmax:"):
        form["teach_grade_max"] = data.split(":", 1)[1]
        form["step"] = "education"
        await query.message.reply_text(
            texts.ASK_EDUCATION, reply_markup=choice_keyboard("education", EDUCATIONS)
        )
        return
    if data.startswith("education:"):
        form["education"] = data.split(":", 1)[1]
        await _ask_gender(query.message, form)
        return
    if data.startswith("gender:"):
        form["gender"] = data.split(":", 1)[1]
        form["step"] = "fee_min"
        await query.message.reply_text(texts.ASK_FEE_MIN)
        return
    if data.startswith("mode:"):
        value = data.split(":", 1)[1]
        modes = form.setdefault("modes", [])
        if value == "done":
            if not modes:
                await query.message.reply_text(texts.ERROR_CODES["no_modes"])
                return
            form["step"] = "area"
            await query.message.reply_text(
                texts.ASK_AREA,
                reply_markup=multi_keyboard("area", AREAS, form.setdefault("areas", [])),
            )
            return
        if value in modes:
            modes.remove(value)
        else:
            modes.append(value)
        await query.edit_message_reply_markup(reply_markup=multi_keyboard("mode", MODES, modes))
        return
    if data.startswith("area:"):
        value = data.split(":", 1)[1]
        areas = form.setdefault("areas", [])
        if value == "done":
            if not areas:
                await query.message.reply_text(texts.ERROR_CODES["no_areas"])
                return
            form["step"] = "detail"
            await query.message.reply_text(texts.ASK_DETAIL)
            return
        if value in areas:
            areas.remove(value)
        else:
            areas.append(value)
        await query.edit_message_reply_markup(reply_markup=multi_keyboard("area", AREAS, areas))
        return
    if data.startswith("language:"):
        value = data.split(":", 1)[1]
        if value == "done":
            await _after_languages(query.message, form)
            return
        if value in form["languages"]:
            form["languages"].remove(value)
        else:
            form["languages"].append(value)
        await query.edit_message_reply_markup(
            reply_markup=multi_keyboard("language", LANGUAGES, form["languages"])
        )
        return
    if data == "form:skip" and form.get("step") in {"start", "remarks"}:
        if form["step"] == "start":
            form["start_within_days"] = None
            form["step"] = "languages"
            await query.message.reply_text(
                texts.ASK_LANGUAGES,
                reply_markup=multi_keyboard("language", LANGUAGES, form["languages"]),
            )
            return
        form["remarks"] = None
        await _show_preview(query.message, form)
        return
    if data.startswith("novideo:"):
        form["no_video"] = data.endswith(":yes")
        form["step"] = "remarks"
        await query.message.reply_text(texts.ASK_REMARKS, reply_markup=skip_keyboard())
        return
    if data.startswith("trial:"):
        form["free_trial"] = data.endswith(":yes")
        form["step"] = "remarks"
        await query.message.reply_text(texts.ASK_REMARKS, reply_markup=skip_keyboard())
        return
    if data == "form:confirm":
        await publish_form(update, context)


async def on_text(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.message is None or update.message.text is None:
        return
    from telegram_bot.contact import handle_contact_text

    if await handle_contact_text(update, context):
        return
    form = context.user_data.get("form")
    if form is None:
        return
    text = update.message.text.strip()
    step = form.get("step")
    if step == "subject_note":
        await _advance_subject_note(update.message, form, text)
        return
    if step in {"fee_min", "fee_max", "lessons", "minutes", "start"}:
        if not text.isdigit() or int(text) <= 0:
            await update.message.reply_text(texts.INVALID_NUMBER)
            return
        number = int(text)
        if step == "fee_min":
            form["fee_min"] = number
            form["step"] = "fee_max"
            await update.message.reply_text(texts.ASK_FEE_MAX)
            return
        if step == "fee_max":
            form["fee_max"] = number
            form["step"] = "mode"
            await update.message.reply_text(
                texts.ASK_MODE,
                reply_markup=multi_keyboard("mode", MODES, form.setdefault("modes", [])),
            )
            return
        if step == "lessons":
            form["lessons_per_week"] = number
            form["step"] = "minutes"
            await update.message.reply_text(texts.ASK_MINUTES)
            return
        if step == "minutes":
            form["minutes_per_lesson"] = number
            form["step"] = "start"
            await update.message.reply_text(texts.ASK_START, reply_markup=skip_keyboard())
            return
        form["start_within_days"] = number
        form["step"] = "languages"
        await update.message.reply_text(
            texts.ASK_LANGUAGES,
            reply_markup=multi_keyboard("language", LANGUAGES, form["languages"]),
        )
        return
    if step == "detail":
        form["detail_location"] = text
        form["step"] = "lessons"
        await update.message.reply_text(texts.ASK_LESSONS)
        return
    if step == "remarks":
        form["remarks"] = text
        await _show_preview(update.message, form)


async def _advance_subject_note(message, form: dict, note: str | None) -> None:
    index = form["note_index"]
    notes = form.setdefault("notes", {})
    if note:
        notes[form["subjects"][index]] = note
    if index + 1 < len(form["subjects"]):
        form["note_index"] = index + 1
        await message.reply_text(texts.ASK_SUBJECT_NOTE, reply_markup=skip_keyboard())
        return
    if form["kind"] == CaseKind.STUDENT:
        form["step"] = "grade"
        await message.reply_text(texts.ASK_GRADE, reply_markup=choice_keyboard("grade", GRADES))
        return
    form["step"] = "teachmin"
    await message.reply_text(texts.ASK_TEACH_MIN, reply_markup=choice_keyboard("teachmin", GRADES))


async def _ask_gender(message, form: dict) -> None:
    form["step"] = "gender"
    await message.reply_text(texts.ASK_GENDER, reply_markup=choice_keyboard("gender", GENDERS))


async def _after_languages(message, form: dict) -> None:
    if form["kind"] == CaseKind.STUDENT:
        form["step"] = "novideo"
        await message.reply_text(texts.ASK_NO_VIDEO, reply_markup=yes_no_keyboard("novideo"))
        return
    form["step"] = "trial"
    await message.reply_text(texts.ASK_FREE_TRIAL, reply_markup=yes_no_keyboard("trial"))


async def _show_preview(message, form: dict) -> None:
    form["step"] = "preview"
    case = _case_from_form(form)
    await message.reply_text(texts.ASK_PREVIEW)
    await message.reply_text(render_card(case), reply_markup=preview_keyboard())


def _case_from_form(form: dict):
    from heytutor_core.models import Case, CaseSubject

    case = Case(
        id=0,
        kind=form["kind"],
        gender=form.get("gender", "男"),
        grade=form.get("grade"),
        education=form.get("education"),
        teach_grade_min=form.get("teach_grade_min"),
        teach_grade_max=form.get("teach_grade_max"),
        fee_min=form.get("fee_min", 0),
        fee_max=form.get("fee_max", 0),
        mode=",".join(form.get("modes", [])),
        area=",".join(form.get("areas", [])),
        detail_location=form.get("detail_location", ""),
        lessons_per_week=form.get("lessons_per_week", 1),
        minutes_per_lesson=form.get("minutes_per_lesson", 60),
        start_within_days=form.get("start_within_days"),
        languages=",".join(form.get("languages", [])),
        no_video=form.get("no_video", False),
        free_trial=form.get("free_trial", False),
        remarks=form.get("remarks"),
        status="open",
        created_at=utcnow(),
        updated_at=utcnow(),
    )
    notes = form.get("notes", {})
    case.subjects = [
        CaseSubject(subject=subject, note=notes.get(subject), position=index)
        for index, subject in enumerate(form.get("subjects", []))
    ]
    return case


def _input_from_form(form: dict) -> CaseInput:
    notes = form.get("notes", {})
    return CaseInput(
        kind=form["kind"],
        gender=form["gender"],
        subjects=[SubjectInput(subject, notes.get(subject)) for subject in form["subjects"]],
        fee_min=form["fee_min"],
        fee_max=form["fee_max"],
        modes=form["modes"],
        areas=form["areas"],
        detail_location=form["detail_location"],
        lessons_per_week=form["lessons_per_week"],
        minutes_per_lesson=form["minutes_per_lesson"],
        languages=form.get("languages", []),
        grade=form.get("grade"),
        education=form.get("education"),
        teach_grade_min=form.get("teach_grade_min"),
        teach_grade_max=form.get("teach_grade_max"),
        start_within_days=form.get("start_within_days"),
        no_video=form.get("no_video", False),
        free_trial=form.get("free_trial", False),
        remarks=form.get("remarks"),
    )


async def publish_form(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    message = query.message if query else update.message
    if message is None:
        return
    form = context.user_data.get("form")
    if form is None:
        await message.reply_text(texts.FORM_CANCELLED)
        return
    now = utcnow()
    settings = _settings(context)
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        if user is None:
            return
        try:
            edit_id = form.get("edit_id")
            if edit_id:
                existing = await get_case(session, int(edit_id))
                if existing is None:
                    raise DomainError("case_unavailable")
                from heytutor_core.cases import edit_case

                case = await edit_case(session, user, existing, _input_from_form(form), now)
            else:
                case = await create_case(session, user, _input_from_form(form), now)
        except DomainError as exc:
            await session.rollback()
            await message.reply_text(error_text(exc.code))
            return
        if case.message_id is None:
            posted = await publish_case(context.bot, settings, case)
            if posted:
                await mark_posted(session, case, channel_id=posted[0], message_id=posted[1])
        else:
            await sync_case_post(context.bot, settings, case)
        await session.commit()
        case_id = case.id
        edited = bool(form.get("edit_id"))
    context.user_data.pop("form", None)
    await message.reply_text(texts.CASE_UPDATED if edited else texts.CASE_PUBLISHED)
    target_id = context.user_data.pop("after_form_apply", None)
    if target_id:
        await submit_apply(update, context, case_id, int(target_id))


async def show_my_cases(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    message = update.message or (update.callback_query.message if update.callback_query else None)
    if message is None:
        return
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        if user is None:
            return
        cases = await list_user_cases(session, user.id)
        await session.commit()
    if not cases:
        await message.reply_text(texts.NO_CASES)
        return
    for case in cases:
        await message.reply_text(
            render_card(case, include_status=True),
            reply_markup=case_actions(case.id, case.status),
        )


async def handle_case_action(update: Update, context: ContextTypes.DEFAULT_TYPE, data: str) -> None:
    query = update.callback_query
    if query is None or query.message is None:
        return
    _, action, raw_id = data.split(":")
    case_id = int(raw_id)
    now = utcnow()
    settings = _settings(context)
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        case = await get_case(session, case_id)
        if user is None or case is None:
            await session.commit()
            await query.message.reply_text(texts.UNKNOWN_LINK)
            return
        try:
            if action == "close":
                await close_case(session, user, case, now)
                reply = texts.CASE_CLOSED
            elif action == "hide":
                await hide_case(session, case, reason=HiddenReason.OWNER, now=now, actor=user)
                reply = texts.CASE_HIDDEN
            elif action in {"restore", "active"}:
                if action == "active" and case.status == CaseStatus.OPEN:
                    case.inactivity_prompted_at = None
                    reply = texts.CASE_RESTORED
                else:
                    await restore_case(session, case, now=now, actor=user)
                    reply = texts.CASE_RESTORED
            elif action == "edit":
                await session.commit()
                await start_form(update, context, case.kind, require_contact=False)
                context.user_data["form"]["edit_id"] = case.id
                return
            else:
                await session.commit()
                return
        except DomainError as exc:
            await session.rollback()
            await query.message.reply_text(error_text(exc.code))
            return
        await session.commit()
        await sync_case_post(context.bot, settings, case)
    await query.message.reply_text(reply)


async def handle_application_action(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE,
    data: str,
) -> None:
    query = update.callback_query
    if query is None or query.message is None:
        return
    _, action, raw_id = data.split(":")
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        from heytutor_core.applications import get_application

        application = await get_application(session, int(raw_id))
        if user is None or application is None:
            await session.commit()
            await query.message.reply_text(texts.UNKNOWN_LINK)
            return
        try:
            if action == "accept":
                await session.commit()
                from telegram_bot.contact import ensure_contact

                resume = {
                    "action": "accept",
                    "application_id": application.id,
                    "chat_id": query.message.chat_id,
                    "message_id": query.message.message_id,
                }
                if not await ensure_contact(update, context, resume):
                    return
                await _accept_and_share(update, context, resume)
                return
            if action == "decline":
                await decline_application(session, application=application, actor=user, now=now)
                applicant = await session.get(User, application.applicant_user_id)
                await session.commit()
                await _clear_application_buttons(query)
                await query.message.reply_text(texts.APPLICATION_DECLINED)
                if applicant is not None:
                    await _safe_send(context, applicant.telegram_id, texts.APPLICATION_DECLINED)
                return
            if action == "withdraw":
                await withdraw_application(session, application=application, actor=user, now=now)
                await session.commit()
                await query.message.reply_text(texts.APPLICATION_WITHDRAWN)
                return
        except DomainError as exc:
            await session.rollback()
            await query.message.reply_text(error_text(exc.code))
            return
    await session.commit()


async def show_applications(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    message = update.message or (update.callback_query.message if update.callback_query else None)
    if message is None:
        return
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        if user is None:
            return
        applications = await list_applications_for_user(session, user.id)
        premium = is_premium(user, now)
        lines = []
        buttons = []
        for application in applications:
            status = effective_status(application, now)
            target = await get_case(session, application.target_case_id)
            label = render_card(target).splitlines()[0] if target else str(application.id)
            lines.append(f"{label} — {status}")
            if application.recipient_user_id == user.id and status == ApplicationStatus.PENDING:
                buttons.append(application_keyboard(application.id))
            elif application.recipient_user_id == user.id and status == ApplicationStatus.MISSED:
                if premium:
                    buttons.append(application_keyboard(application.id))
                else:
                    lines.append(texts.APPLICATION_MISSED_FREE)
            elif application.applicant_user_id == user.id and status == ApplicationStatus.PENDING:
                from telegram import InlineKeyboardButton, InlineKeyboardMarkup

                buttons.append(
                    InlineKeyboardMarkup(
                        [
                            [
                                InlineKeyboardButton(
                                    texts.WITHDRAW_BUTTON,
                                    callback_data=f"app:withdraw:{application.id}",
                                )
                            ]
                        ]
                    )
                )
        await session.commit()
    if not lines:
        await message.reply_text(texts.NO_APPLICATIONS)
        return
    await message.reply_text("\n".join(lines))
    for markup in buttons:
        await message.reply_text(texts.MENU_APPLICATIONS, reply_markup=markup)


async def show_matches(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    message = update.message or (update.callback_query.message if update.callback_query else None)
    if message is None:
        return
    now = utcnow()
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        if user is None:
            return
        matches = await list_matches_for_user(session, user.id)
        lines = []
        for match in matches:
            other_id = (
                match.tutor_user_id if match.student_user_id == user.id else match.student_user_id
            )
            other = await session.get(User, other_id)
            from telegram_bot.contact import format_contact_block

            block = format_contact_block(other)
            if block:
                lines.append(block)
        await session.commit()
    await message.reply_text("\n\n".join(lines) if lines else texts.NO_MATCHES)


async def my_cases_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await show_my_cases(update, context)


async def applications_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await show_applications(update, context)


async def matches_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await show_matches(update, context)


async def new_case_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.message:
        await update.message.reply_text(texts.START_NEW, reply_markup=role_keyboard())


async def resume_accept(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE,
    resume: dict,
) -> None:
    await _accept_and_share(update, context, resume)


async def _accept_and_share(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE,
    resume: dict,
) -> None:
    message = update.message or (update.callback_query.message if update.callback_query else None)
    if message is None:
        return
    now = utcnow()
    settings = _settings(context)
    async with _runtime(context).session_factory() as session:
        user = await _load_user(session, update, now)
        from heytutor_core.applications import get_application

        application = await get_application(session, int(resume["application_id"]))
        if user is None or application is None:
            await session.commit()
            await message.reply_text(texts.UNKNOWN_LINK)
            return
        try:
            match = await accept_application(session, application=application, actor=user, now=now)
        except DomainError as exc:
            await session.rollback()
            await message.reply_text(error_text(exc.code))
            return
        student = await session.get(User, match.student_user_id)
        tutor = await session.get(User, match.tutor_user_id)
        student_case = await get_case(session, match.student_case_id)
        await session.commit()
        if student_case is not None:
            await sync_case_post(context.bot, settings, student_case)
    await _clear_stored_buttons(context, resume)
    await _share_contacts(context, student, tutor)


async def _clear_application_buttons(query) -> None:
    try:
        await query.edit_message_reply_markup(reply_markup=None)
    except Exception:
        logger.exception("Could not clear application buttons")


async def _clear_stored_buttons(context: ContextTypes.DEFAULT_TYPE, resume: dict) -> None:
    chat_id = resume.get("chat_id")
    message_id = resume.get("message_id")
    if chat_id is None or message_id is None:
        return
    try:
        await context.bot.edit_message_reply_markup(
            chat_id=chat_id,
            message_id=message_id,
            reply_markup=None,
        )
    except Exception:
        logger.exception("Could not clear application buttons")


async def _share_contacts(
    context: ContextTypes.DEFAULT_TYPE,
    student: User | None,
    tutor: User | None,
) -> None:
    if student is None or tutor is None:
        return
    from telegram_bot.contact import format_contact_block

    await _safe_send(
        context,
        student.telegram_id,
        f"{texts.APPLICATION_ACCEPTED}\n\n{format_contact_block(tutor)}",
    )
    await _safe_send(
        context,
        tutor.telegram_id,
        f"{texts.APPLICATION_ACCEPTED}\n\n{format_contact_block(student)}",
    )


async def _safe_send(context: ContextTypes.DEFAULT_TYPE, chat_id: int, text: str) -> None:
    try:
        await context.bot.send_message(chat_id=chat_id, text=text)
    except Exception:
        logger.exception("Could not message %s", chat_id)


async def on_error(update: object, context: ContextTypes.DEFAULT_TYPE) -> None:
    logger.exception("Unhandled error", exc_info=context.error)
    if isinstance(update, Update) and update.effective_message:
        await update.effective_message.reply_text(texts.ERROR_GENERIC)


# Imported by admin and claim modules through handlers to avoid cycles at startup.
_ = (get_user_by_telegram_id, match_keyboard)
