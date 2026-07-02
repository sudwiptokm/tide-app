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
  it('position = contributed - share, sorted receivers first', () => {
    const members = [member('A', 100), member('B', 0)];
    const expenses = [
      expense([
        { userId: 'A', amount: 50 },
        { userId: 'B', amount: 50 },
      ]),
    ];
    const rows = buildLedger(members, expenses);
    expect(rows.map((r) => r.userId)).toEqual(['A', 'B']);
    expect(rows[0]).toMatchObject({ userId: 'A', contributed: 100, share: 50, position: 50 });
    expect(rows[1]).toMatchObject({ userId: 'B', contributed: 0, share: 50, position: -50 });
  });

  it('positions sum to zero across the group', () => {
    const members = [member('A', 90), member('B', 30), member('C', 0)];
    const expenses = [
      expense([
        { userId: 'A', amount: 40 },
        { userId: 'B', amount: 40 },
        { userId: 'C', amount: 40 },
      ]),
    ];
    const rows = buildLedger(members, expenses);
    const sum = rows.reduce((a, r) => a + r.position, 0);
    expect(Math.abs(sum)).toBeLessThan(0.005);
  });

  it('a member square with their share has position ~0', () => {
    const members = [member('A', 50), member('B', 50)];
    const expenses = [
      expense([
        { userId: 'A', amount: 50 },
        { userId: 'B', amount: 50 },
      ]),
    ];
    const rows = buildLedger(members, expenses);
    expect(rows.every((r) => Math.abs(r.position) < 0.005)).toBe(true);
  });
});
