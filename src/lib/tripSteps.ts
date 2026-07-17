export type TripStep = 'invite' | 'kitty' | 'expense' | 'settle';

/**
 * The kitty is winding down — under 20% of what was collected still remains
 * (negative remaining = overspent, also low). Single source of truth shared by
 * the settle nudge here and the dashboard's low-kitty banner in index.tsx.
 */
export function isKittyLow(collected: number, remaining: number): boolean {
  return collected > 0 && remaining / collected < 0.2;
}

/**
 * The single earliest incomplete onboarding step for a trip, or null when the
 * trip needs no nudge. Pure — mirrors the derive-and-test pattern of feedback.ts.
 * Priority is first-match-wins in the order below.
 */
export function nextTripStep(args: {
  status?: 'open' | 'closed';
  memberCount: number;
  collected: number;
  expenseCount: number;
  remaining: number;
}): TripStep | null {
  if (args.status === 'closed') return null;
  if (args.memberCount <= 1) return 'invite';
  if (args.collected === 0) return 'kitty';
  if (args.expenseCount === 0) return 'expense';
  // Settle is not an empty-state; only nudge when the kitty is winding down.
  // (collected === 0 already returned 'kitty', so no divide-by-zero here.)
  if (isKittyLow(args.collected, args.remaining)) return 'settle';
  return null;
}
