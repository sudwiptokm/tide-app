import { buildLedger } from '../derive';
import type { Expense, Member } from '@/data/types';

const member = (userId: string, contributed: number): Member =>
  ({
    userId,
    displayName: userId,
    initials: userId.slice(0, 2).toUpperCase(),
    avatarColor: '#000',
    role: 'member',
    contributed,
  } as Member);

const expense = (shares: { userId: string; amount: number }[]): Expense =>
  ({
    id: 'e',
    tripId: 't',
    title: 'x',
    category: 'Food',
    amount: shares.reduce((a, s) => a + s.amount, 0),
    paidBy: shares[0].userId,
    splitType: 'equal',
    shares,
  } as Expense);

describe('buildLedger', () => {
  it('computes contributed and share per member, preserving input order', () => {
    const members = [member('A', 100), member('B', 0)];
    const expenses = [
      expense([
        { userId: 'A', amount: 50 },
        { userId: 'B', amount: 50 },
      ]),
    ];
    const rows = buildLedger(members, expenses);
    expect(rows.map((r) => r.userId)).toEqual(['A', 'B']);
    expect(rows[0]).toMatchObject({ userId: 'A', contributed: 100, share: 50 });
    expect(rows[1]).toMatchObject({ userId: 'B', contributed: 0, share: 50 });
  });

  it('sums a member share across multiple expenses', () => {
    const members = [member('A', 0)];
    const expenses = [
      expense([{ userId: 'A', amount: 30 }]),
      expense([{ userId: 'A', amount: 20 }]),
    ];
    const rows = buildLedger(members, expenses);
    expect(rows[0].share).toBe(50);
  });
});
