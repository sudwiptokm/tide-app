import { foldLedger, type RawLedgerRow } from '../../../convex/lib/ledger';

const row = (ts: number, kind: RawLedgerRow['kind'], amount: number): RawLedgerRow =>
  ({ id: `${ts}`, ts, kind, actor: 'u', amount, label: '' });

describe('foldLedger', () => {
  it('computes a running pot balance in chronological order', () => {
    const rows = [
      row(3, 'expense', -50),
      row(1, 'contribution', 100),
      row(2, 'contribution', 100),
    ];
    const out = foldLedger(rows);
    expect(out.map((r) => r.potBalanceAfter)).toEqual([150, 200, 100]);
    expect(out[0].ts).toBe(3);
  });

  it('informational rows (0) do not move the balance', () => {
    const out = foldLedger([row(1, 'contribution', 100), row(2, 'due_created', 0)]);
    expect(out[0].potBalanceAfter).toBe(100);
    expect(out[1].potBalanceAfter).toBe(100);
  });
});
