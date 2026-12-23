import logging

from sqlalchemy import select
from telegram.ext import Application, ContextTypes

from heytutor_core.applications import expire_due_applications
from heytutor_core.cases import hide_case, mark_posted
from heytutor_core.inactivity import InactivityThresholds, cases_needing_attention
from heytutor_core.models import Case, CaseStatus, HiddenReason
from telegram_bot import texts
from telegram_bot.broadcast import publish_case, sync_case_post
from telegram_bot.cases_lookup import load_case
from telegram_bot.config import Settings
from telegram_bot.keyboards import inactivity_keyboard
from telegram_bot.runtime import Runtime, utcnow

logger = logging.getLogger(__name__)


def schedule_jobs(application: Application) -> None:
    if application.job_queue is None:
        return
    application.job_queue.run_repeating(expire_job, interval=60, first=10)
    application.job_queue.run_repeating(retry_posts_job, interval=120, first=20)
    application.job_queue.run_repeating(inactivity_job, interval=24 * 60 * 60, first=30)


async def expire_job(context: ContextTypes.DEFAULT_TYPE) -> None:
    runtime: Runtime = context.application.bot_data["runtime"]
    now = utcnow()
    async with runtime.session_factory() as session:
        expired = await expire_due_applications(session, now)
        notices = []
        for application in expired:
            if application.expiry_notified:
                continue
            application.expiry_notified = True
            notices.append(
                (application.applicant_user_id, application.recipient_user_id, application.id)
            )
        await session.commit()
    from heytutor_core.models import User

    async with runtime.session_factory() as session:
        for applicant_id, recipient_id, _application_id in notices:
            applicant = await session.get(User, applicant_id)
            recipient = await session.get(User, recipient_id)
            if applicant:
                await _send(context, applicant.telegram_id, texts.APPLICATION_MISSED)
            if recipient:
                await _send(context, recipient.telegram_id, texts.APPLICATION_MISSED)


async def retry_posts_job(context: ContextTypes.DEFAULT_TYPE) -> None:
    runtime: Runtime = context.application.bot_data["runtime"]
    settings: Settings = context.application.bot_data["settings"]
    async with runtime.session_factory() as session:
        result = await session.scalars(
            select(Case).where(Case.status == CaseStatus.OPEN, Case.message_id.is_(None))
        )
        for case in result:
            loaded = await load_case(session, case.id)
            if loaded is None or loaded.is_seed:
                continue
            posted = await publish_case(context.bot, settings, loaded)
            if posted:
                await mark_posted(session, loaded, channel_id=posted[0], message_id=posted[1])
        await session.commit()


async def inactivity_job(context: ContextTypes.DEFAULT_TYPE) -> None:
    runtime: Runtime = context.application.bot_data["runtime"]
    settings: Settings = context.application.bot_data["settings"]
    now = utcnow()
    thresholds = InactivityThresholds(
        inactive_days=settings.inactivity_days,
        miss_limit=settings.inactivity_misses,
        grace_days=settings.inactivity_grace_days,
    )
    async with runtime.session_factory() as session:
        decisions = await cases_needing_attention(session, now, thresholds)
        prompt_count = sum(1 for _user, _case, action in decisions if action == "prompt")
        hide_count = sum(1 for _user, _case, action in decisions if action == "hide")
        if settings.inactivity_report_only:
            await session.commit()
            report = texts.INACTIVITY_REPORT.format(prompt=prompt_count, hide=hide_count)
            for admin_id in settings.admin_ids:
                await _send(context, admin_id, report)
            return
        for user, case, action in decisions:
            loaded = await load_case(session, case.id)
            if loaded is None:
                continue
            if action == "prompt":
                loaded.inactivity_prompted_at = now
                try:
                    await context.bot.send_message(
                        chat_id=user.telegram_id,
                        text=texts.INACTIVITY_PROMPT.format(number=f"{loaded.id}"),
                        reply_markup=inactivity_keyboard(loaded.id),
                    )
                except Exception:
                    await hide_case(
                        session,
                        loaded,
                        reason=HiddenReason.INACTIVE,
                        now=now,
                        actor=user,
                    )
                    await sync_case_post(context.bot, settings, loaded)
            elif action == "hide":
                await hide_case(
                    session,
                    loaded,
                    reason=HiddenReason.INACTIVE,
                    now=now,
                    actor=user,
                )
                await sync_case_post(context.bot, settings, loaded)
                await _send(
                    context,
                    user.telegram_id,
                    texts.INACTIVITY_HIDDEN.format(number=str(loaded.id)),
                )
        await session.commit()


async def _send(context: ContextTypes.DEFAULT_TYPE, chat_id: int, text: str) -> None:
    try:
        await context.bot.send_message(chat_id=chat_id, text=text)
    except Exception:
        logger.exception("Job could not message %s", chat_id)
