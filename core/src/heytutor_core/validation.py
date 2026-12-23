import re

CONTACT_PATTERN = re.compile(
    r"(@[A-Za-z0-9_]{4,})|(https?://)|(www\.)|(t\.me/)|(\+?\d[\d\s-]{6,}\d)",
    re.IGNORECASE,
)


def contains_contact(text: str) -> bool:
    return CONTACT_PATTERN.search(text) is not None
