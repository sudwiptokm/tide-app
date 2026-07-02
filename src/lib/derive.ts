import type { Balance, Contribution, Expense, Member } from '@/data/types';
import { round2 } from './settle';

/**
 * Derived values — compute, don't store.
 * net balance = contributed − (sum of their shares of all expenses).
 */

export function memberShareTotal(userId: string, expenses: Expense[]): number {
  let total = 0;
  for (const e of expenses) {
    for (const s of e.shares) if (s.userId === userId) total += s.amount;
  }
  return round2(total);
}

export function computeBalance(
  member: Member,
  expenses: Expense[],
  contributions: Contribution[],
): Balance {
  const contributed = round2(
    contributions
      .filter((c) => c.userId === member.userId)
      .reduce((a, c) => a + c.amount, member.contributed - sumContrib(member.userId, contributions)),
  );
  const share = memberShareTotal(member.userId, expenses);
  const net = round2(contributed - share);
  return {
    userId: member.userId,
    contributed,
    share,
    net,
    label: net > 0.005 ? 'to receive' : net < -0.005 ? 'to chip in' : 'all even',
  };
}

function sumContrib(userId: string, contributions: Contribution[]): number {
  return contributions.filter((c) => c.userId === userId).reduce((a, c) => a + c.amount, 0);
}

export function labelFor(net: number): Balance['label'] {
  return net > 0.005 ? 'to receive' : net < -0.005 ? 'to chip in' : 'all even';
}

export function kittySpent(expenses: Expense[]): number {
  return round2(expenses.reduce((a, e) => a + e.amount, 0));
}

export function kittyCollected(contributions: Contribution[]): number {
  return round2(contributions.reduce((a, c) => a + c.amount, 0));
}

export type LedgerRow<M extends { userId: string; contributed: number } = Member> = {
  userId: string;
  member: M;
  contributed: number;
  share: number;
  /** contributed − share. positive = gets money back, negative = owes. */
  position: number;
};

/**
 * Final positions for every member, payouts excluded, so the numbers stay
 * meaningful after a trip is fully settled. Sorted receivers-first.
 */
export function buildLedger<M extends { userId: string; contributed: number }>(
  members: M[],
  expenses: Expense[],
): LedgerRow<M>[] {
  return members
    .map((member) => {
      const share = memberShareTotal(member.userId, expenses);
      return {
        userId: member.userId,
        member,
        contributed: round2(member.contributed),
        share,
        position: round2(member.contributed - share),
      };
    })
    .sort((a, b) => b.position - a.position);
}
