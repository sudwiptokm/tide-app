export type TripStep = 'invite' | 'kitty' | 'expense' | 'settle';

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
  // Settle is not an empty-state; only nudge when the kitty is winding down
  // (<20% left) — the same "low" signal index.tsx already computes. The
  // collected > 0 guard also prevents divide-by-zero (collected === 0 already
  // returned 'kitty' above).
  if (args.collected > 0 && args.remaining / args.collected < 0.2) return 'settle';
  return null;
}
