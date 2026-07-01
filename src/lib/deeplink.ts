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
