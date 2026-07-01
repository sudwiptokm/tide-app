import { mapInvitePath } from '@/lib/deeplink';

/**
 * expo-router calls this for every inbound deep link (cold or warm start).
 * Invite links are rewritten to the Join screen; everything else is unchanged.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string | null {
  return mapInvitePath(path) ?? path;
}
