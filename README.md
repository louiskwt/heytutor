# Kasefy

A Tutor and Student matching platform that supports Tutor to kickstart their business and help students get help quickly and easily.

## bots

Telegram bot for broadcasting student and tutor cases and letting either side start a match. See [bots/telegram_bot/README.md](bots/telegram_bot/README.md).

## web

The web client lives in [web/kasefy-web](web/kasefy-web). It is a single responsive page listing the cases for students and tutors in a single list.

An admin page for students and tutors to update and manage their profile; and profile management and update flow can be shared with Telegram bot and let users do the same action via the bot.

## Development

```bash
uv sync --all-packages --group dev
uv run ruff check .
uv run ruff format --check .
uv run pytest
```

SQLite is the default database. Postgres is used before launch:

```bash
docker compose up -d
```

## Remaining legacy names

These identifiers stay unchanged so existing data, sessions and deployments keep working:

- Case IDs `S`/`T` and Telegram deep-link payloads `case_*` / `claim_*`
- Live bot settings in `bots/telegram_bot/.env`

Telegram welcome copy in `bots/telegram_bot/src/telegram_bot/texts.py`, BotFather, channel branding, handles and live bot settings are left for a manual update.
