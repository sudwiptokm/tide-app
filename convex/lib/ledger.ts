import { round2 } from './money';

export type LedgerKind =
  | 'contribution' | 'expense' | 'withdrawal' | 'closeout'
  | 'due_settle' | 'due_created' | 'event';

export type RawLedgerRow = {
  id: string;
  ts: number;
  kind: LedgerKind;
  actor: string;
  amount: number; // signed: + into pot, − out; 0 informational
  label: string;
};

export type LedgerRow = RawLedgerRow & { potBalanceAfter: number };

/** Fold chronologically for a running pot balance, return newest-first. */
export function foldLedger(rows: RawLedgerRow[]): LedgerRow[] {
  const asc = [...rows].sort((a, b) => a.ts - b.ts);
  let bal = 0;
  const out: LedgerRow[] = asc.map((r) => {
    bal = round2(bal + r.amount);
    return { ...r, potBalanceAfter: bal };
  });
  return out.reverse();
}
