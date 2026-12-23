from telegram import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    ReplyKeyboardMarkup,
    ReplyKeyboardRemove,
)

from telegram_bot import texts


def role_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [InlineKeyboardButton(texts.ROLE_STUDENT, callback_data="role:student")],
            [InlineKeyboardButton(texts.ROLE_TUTOR, callback_data="role:tutor")],
        ]
    )


def menu_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [InlineKeyboardButton(texts.MENU_NEW_CASE, callback_data="menu:new")],
            [InlineKeyboardButton(texts.MENU_MY_CASES, callback_data="menu:cases")],
            [InlineKeyboardButton(texts.MENU_APPLICATIONS, callback_data="menu:apps")],
            [InlineKeyboardButton(texts.MENU_MATCHES, callback_data="menu:matches")],
        ]
    )


def choice_keyboard(prefix: str, values: tuple[str, ...] | list[str]) -> InlineKeyboardMarkup:
    rows = [[InlineKeyboardButton(value, callback_data=f"{prefix}:{value}")] for value in values]
    rows.append([InlineKeyboardButton(texts.CANCEL_BUTTON, callback_data="form:cancel")])
    return InlineKeyboardMarkup(rows)


def multi_keyboard(
    prefix: str,
    values: tuple[str, ...],
    selected: list[str],
) -> InlineKeyboardMarkup:
    rows = []
    for value in values:
        mark = "✓ " if value in selected else ""
        rows.append([InlineKeyboardButton(f"{mark}{value}", callback_data=f"{prefix}:{value}")])
    rows.append(
        [
            InlineKeyboardButton(texts.DONE_BUTTON, callback_data=f"{prefix}:done"),
            InlineKeyboardButton(texts.CANCEL_BUTTON, callback_data="form:cancel"),
        ]
    )
    return InlineKeyboardMarkup(rows)


def skip_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton(texts.SKIP_BUTTON, callback_data="form:skip"),
                InlineKeyboardButton(texts.CANCEL_BUTTON, callback_data="form:cancel"),
            ]
        ]
    )


def yes_no_keyboard(prefix: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton(texts.YES_BUTTON, callback_data=f"{prefix}:yes"),
                InlineKeyboardButton(texts.NO_BUTTON, callback_data=f"{prefix}:no"),
            ],
            [InlineKeyboardButton(texts.CANCEL_BUTTON, callback_data="form:cancel")],
        ]
    )


def preview_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton(texts.CONFIRM_BUTTON, callback_data="form:confirm"),
                InlineKeyboardButton(texts.CANCEL_BUTTON, callback_data="form:cancel"),
            ]
        ]
    )


def match_keyboard(bot_username: str, case_id: int) -> InlineKeyboardMarkup:
    url = f"https://t.me/{bot_username}?start=case_{case_id}"
    return InlineKeyboardMarkup([[InlineKeyboardButton(texts.MATCH_BUTTON, url=url)]])


def application_keyboard(application_id: int, *, accept: bool = True) -> InlineKeyboardMarkup:
    row = []
    if accept:
        row.append(
            InlineKeyboardButton(texts.ACCEPT_BUTTON, callback_data=f"app:accept:{application_id}")
        )
    row.append(
        InlineKeyboardButton(texts.DECLINE_BUTTON, callback_data=f"app:decline:{application_id}")
    )
    return InlineKeyboardMarkup([row])


def contact_keyboard() -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        [[KeyboardButton(texts.CONTACT_SHARE_BUTTON, request_contact=True)]],
        resize_keyboard=True,
        one_time_keyboard=True,
    )


def contact_remove_keyboard() -> ReplyKeyboardRemove:
    return ReplyKeyboardRemove()


def contact_yes_no_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton(texts.YES_BUTTON, callback_data="contact:whatsapp:yes"),
                InlineKeyboardButton(texts.NO_BUTTON, callback_data="contact:whatsapp:no"),
            ],
            [InlineKeyboardButton(texts.CANCEL_BUTTON, callback_data="contact:cancel")],
        ]
    )


def contact_skip_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton(texts.SKIP_BUTTON, callback_data="contact:skip"),
                InlineKeyboardButton(texts.CANCEL_BUTTON, callback_data="contact:cancel"),
            ]
        ]
    )


def case_actions(case_id: int, status: str) -> InlineKeyboardMarkup:
    rows = []
    if status in {"open", "hidden"}:
        rows.append(
            [
                InlineKeyboardButton(texts.EDIT_BUTTON, callback_data=f"case:edit:{case_id}"),
                InlineKeyboardButton(texts.CLOSE_BUTTON, callback_data=f"case:close:{case_id}"),
            ]
        )
    if status == "open":
        rows.append([InlineKeyboardButton(texts.HIDE_BUTTON, callback_data=f"case:hide:{case_id}")])
    if status == "hidden":
        rows.append(
            [InlineKeyboardButton(texts.RESTORE_BUTTON, callback_data=f"case:restore:{case_id}")]
        )
    return InlineKeyboardMarkup(rows)


def inactivity_keyboard(case_id: int) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton(
                    texts.STILL_ACTIVE_BUTTON, callback_data=f"case:active:{case_id}"
                ),
                InlineKeyboardButton(texts.HIDE_BUTTON, callback_data=f"case:hide:{case_id}"),
            ]
        ]
    )
