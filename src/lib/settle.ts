/**
 * Settle-up algorithm — pure, UI-independent, unit-testable.
 *
 * Tide routes every transfer through the kitty (member→kitty / kitty→member)
 * rather than peer-to-peer, matching the Record-payment screens. Given each
 * member's net balance (positive = "to receive", negative = "to chip in"),
 * the minimal kitty-routed plan is one transfer per member with a nonzero
 * balance: debtors pay the kitty, the kitty pays creditors.
 */

export type NetBalance = { userId: string; net: number };

export type PlannedTransfer = {
  from: string | 'kitty';
  to: string | 'kitty';
  amount: number;
  direction: 'in' | 'out';
};

const EPS = 0.005;

/** Kitty-routed settlement plan (what the UI uses). */
export function settleViaKitty(balances: NetBalance[]): PlannedTransfer[] {
  const plan: PlannedTransfer[] = [];
  for (const b of balances) {
    if (b.net < -EPS) {
      plan.push({ from: b.userId, to: 'kitty', amount: round2(-b.net), direction: 'in' });
    } else if (b.net > EPS) {
      plan.push({ from: 'kitty', to: b.userId, amount: round2(b.net), direction: 'out' });
    }
  }
  // debtors (chip in) first, then creditors (receive) — gentle ordering
  return plan.sort((a, b) => (a.direction === b.direction ? 0 : a.direction === 'in' ? -1 : 1));
}

/**
 * Classic greedy minimal peer-to-peer settlement (at most n-1 transfers).
 * Kept for reference / testing; Tide's UI uses settleViaKitty.
 */
export function settlePeerToPeer(balances: NetBalance[]): PlannedTransfer[] {
  const creditors = balances
    .filter((b) => b.net > EPS)
    .map((b) => ({ ...b }))
    .sort((a, b) => b.net - a.net);
  const debtors = balances
    .filter((b) => b.net < -EPS)
    .map((b) => ({ ...b }))
    .sort((a, b) => a.net - b.net);

  const plan: PlannedTransfer[] = [];
  let ci = 0;
  let di = 0;
  while (ci < creditors.length && di < debtors.length) {
    const c = creditors[ci];
    const d = debtors[di];
    const amount = Math.min(c.net, -d.net);
    plan.push({ from: d.userId, to: c.userId, amount: round2(amount), direction: 'out' });
    c.net = round2(c.net - amount);
    d.net = round2(d.net + amount);
    if (c.net <= EPS) ci++;
    if (d.net >= -EPS) di++;
  }
  return plan;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
