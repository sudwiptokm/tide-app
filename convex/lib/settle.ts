/**
 * Settle-up algorithm — server copy (kept in sync with src/lib/settle.ts).
 * Kitty-routed: debtors pay the kitty, the kitty pays creditors. One transfer
 * per nonzero member.
 */
export type NetBalance = { userId: string; net: number };
export type PlannedTransfer = {
  from: string;
  to: string;
  amount: number;
  direction: 'in' | 'out';
};

const EPS = 0.005;

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function settleViaKitty(balances: NetBalance[]): PlannedTransfer[] {
  const plan: PlannedTransfer[] = [];
  for (const b of balances) {
    if (b.net < -EPS) {
      plan.push({ from: b.userId, to: 'kitty', amount: round2(-b.net), direction: 'in' });
    } else if (b.net > EPS) {
      plan.push({ from: 'kitty', to: b.userId, amount: round2(b.net), direction: 'out' });
    }
  }
  return plan.sort((a, b) =>
    a.direction === b.direction ? 0 : a.direction === 'in' ? -1 : 1,
  );
}
