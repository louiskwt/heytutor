const CONTACT_PATTERN =
  /(@[A-Za-z0-9_]{4,})|(https?:\/\/)|(www\.)|(t\.me\/)|(\+?\d[\d\s-]{6,}\d)/i;

export function containsContact(text: string): boolean {
  return CONTACT_PATTERN.test(text);
}