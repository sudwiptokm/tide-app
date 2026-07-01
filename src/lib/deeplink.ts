/**
 * Map an incoming deep-link path to an in-app route.
 *
 * Invite links — custom scheme `tideapp://j/CODE`, host/path forms `j/CODE` and
 * `/j/CODE`, or (once the domain is live) `https://tide.app/j/CODE` — become the
 * Join screen with the code as a query param. Anything else returns null so the
 * caller can pass the original path through unchanged.
 */
export function mapInvitePath(path: string): string | null {
  const match = path.match(/(?:^|\/)j\/([^/?#]+)/i);
  if (!match) return null;
  const code = match[1].trim();
  if (!code) return null;
  return `/trip/join?code=${encodeURIComponent(code)}`;
}

/**
 * Pull an invite code out of arbitrary clipboard text: either a `.../j/CODE`
 * link (custom scheme or https, possibly embedded in a longer message) or a
 * bare code. Returns the code (case preserved — the Join screen uppercases) or
 * null if none is found.
 */
export function extractInviteCode(text: string): string | null {
  const trimmed = text.trim();
  // `\s` (unlike mapInvitePath) stops the code at a space, so a link embedded
  // in prose ("...tide.app/j/CODE now") doesn't swallow the trailing words.
  const linkMatch = trimmed.match(/(?:^|\/)j\/([^/?#\s]+)/i);
  if (linkMatch) return linkMatch[1];
  if (/^[A-Za-z0-9]{4,}$/.test(trimmed)) return trimmed;
  return null;
}
