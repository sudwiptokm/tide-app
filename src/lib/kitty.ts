/**
 * Per-person kitty target derived from the total target and member count.
 * Pure and unit-testable. The server mirrors this in convex/trips.ts using
 * its own round2 (kept in sync, like src/lib/settle.ts ↔ convex/lib/settle.ts).
 */
import { round2 } from './settle';

export function perPersonFromTarget(kittyTarget: number, memberCount: number): number {
  if (memberCount <= 0) return 0;
  return round2(kittyTarget / memberCount);
}
