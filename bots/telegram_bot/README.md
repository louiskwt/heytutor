# TG Bot for HeyTutor

The bot handles case broadcasting, user management, profile updates and matches.

A case is the profile a student or tutor publishes. Either side can press 配對. The other person has 12 hours to accept. After that the application is missed. Free users cannot accept a missed application; premium users can. A decline cannot be retried. A missed or withdrawn application can be retried after 12 hours.

Before publishing, applying, accepting or claiming, the bot asks for a phone number and whether it is on WhatsApp. WeChat is optional. After a match, both sides receive the other person's Telegram handle if they have one, phone number, WhatsApp mark if they said yes, and WeChat if they saved one.

## Setup

```bash
cp .env.example .env
# fill TG_BOT_TOKEN, ADMIN_IDS, BOT_USERNAME and the two channel IDs
uv sync --group dev
cd ../../core && uv run alembic upgrade head
cd ../bots/telegram_bot
uv run telegram-bot
```

The bot must be an admin of both channels so it can post and edit.

## Commands

- `/start` register, or open a case or claim link
- `/contact` view or change phone, WhatsApp and WeChat
- `/newcase` publish a student or tutor case
- `/mycases` view, edit, hide, restore or close
- `/applications` received, sent and missed applications
- `/matches` past matches and contacts
- Admin: `/grant_premium <telegram_id> <days>`, `/hide <case_id> <reason>`, `/unhide <case_id>`, `/takedown <case_id> <reason>`, `/ban <telegram_id>`

## Data tools

```bash
uv run heytutor-seed
uv run heytutor-import core/tests/sample_profiles.csv
```

`heytutor-seed` creates 100 fictional cases for development and refuses to run when `ENVIRONMENT=production`. Seed cases are not posted to the channels. Import creates claim links for real people. Each person opens the link, checks the card, and the case is published only after that.

## Checks

```bash
uv run ruff check .
uv run ruff format --check .
uv run pytest
```

Copy lives in `src/telegram_bot/texts.py` and should be reviewed line by line before the bot is used on public channels.
