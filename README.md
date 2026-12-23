# HeyTutor

A Tutor and Student matching platform that supports Tutor to kickstart their business and help students get help quickly and easily.

## bots

Telegram bot for broadcasting student and tutor cases and letting either side start a match. See [bots/telegram_bot/README.md](bots/telegram_bot/README.md).

## web

A single responsive page listing the cases for students and tutors in a single list.

An admin page for students and tutors to update and manage their profile; and profile management and update flow can be shared with Telegram bot and let users do the same action via the bot.

## Development

```bash
uv sync --group dev
uv run ruff check .
uv run ruff format --check .
uv run pytest
```

SQLite is the default database. Postgres is used before launch:

```bash
docker compose up -d
```
