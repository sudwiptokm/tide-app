import { computeCloseout } from '../closeout';

const M = (userId: string, net: number) => ({ userId, net });

describe('computeCloseout', () => {
  it('all even → no payouts, no dues', () => {
    const r = computeCloseout([M('a', 0), M('b', 0)], 0);
    expect(r.payouts).toEqual([]);
    expect(r.dues).toEqual([]);
  });

  it('surplus, no debtors → creditors paid full, no dues', () => {
    const r = computeCloseout([M('a', 100), M('b', 50)], 150);
    expect(r.dues).toEqual([]);
    expect(r.payouts).toEqual(
      expect.arrayContaining([
        { userId: 'a', amount: 100 },
        { userId: 'b', amount: 50 },
      ]),
    );
    expect(r.payouts.reduce((s, p) => s + p.amount, 0)).toBe(150);
  });

  it('shortfall → pro-rata payouts; dues sum to shortfall', () => {
    const r = computeCloseout([M('a', 910), M('c', 300), M('b', -410)], 800);
    const paidTotal = r.payouts.reduce((s, p) => s + p.amount, 0);
    expect(paidTotal).toBe(800);
    const dueTotal = r.dues.reduce((s, d) => s + d.amount, 0);
    expect(dueTotal).toBe(410);
    expect(r.dues.every((d) => d.debtor === 'b')).toBe(true);
  });

  it('empty pot, one debtor one creditor → full due, no payout', () => {
    const r = computeCloseout([M('a', 90), M('b', -90)], 0);
    expect(r.payouts).toEqual([]);
    expect(r.dues).toEqual([{ debtor: 'b', creditor: 'a', amount: 90 }]);
  });

  it('multi debtor + multi creditor greedy pairing is deterministic', () => {
    const r = computeCloseout(
      [M('a', 60), M('c', 40), M('b', -70), M('d', -30)],
      0,
    );
    expect(r.dues.reduce((s, d) => s + d.amount, 0)).toBe(100);
    expect(r.dues).toEqual([
      { debtor: 'b', creditor: 'a', amount: 60 },
      { debtor: 'b', creditor: 'c', amount: 10 },
      { debtor: 'd', creditor: 'c', amount: 30 },
    ]);
  });
});
