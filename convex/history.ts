import { v } from 'convex/values';
import { query, type QueryCtx } from './_generated/server';
import type { Doc, Id } from './_generated/dataModel';
import { requireUser } from './users';
import { foldLedger, type RawLedgerRow } from './lib/ledger';

export const list = query({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    const tripId = args.tripId;
    const [expenses, contributions, payouts, dues, activity] = await Promise.all([
      ctx.db.query('expenses').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect(),
      ctx.db.query('contributions').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect(),
      ctx.db.query('payouts').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect(),
      ctx.db.query('dues').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect(),
      ctx.db.query('activity').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect(),
    ]);

    const nameOf = await namer(ctx, [
      ...contributions.map((c) => c.userId),
      ...payouts.map((p) => p.userId),
      ...dues.flatMap((d) => [d.debtor, d.creditor]),
      ...expenses.map((e) => e.paidBy),
    ]);

    const rows: RawLedgerRow[] = [];
    for (const e of expenses)
      rows.push({ id: e._id, ts: e._creationTime, kind: 'expense', actor: e.paidBy, amount: -e.amount, label: e.title });
    for (const c of contributions)
      rows.push({ id: c._id, ts: c._creationTime, kind: 'contribution', actor: c.userId, amount: c.amount, label: `${nameOf(c.userId)} chipped in` });
    for (const p of payouts) {
      const kind = p.kind === 'withdrawal' ? 'withdrawal' : p.kind === 'closeout' ? 'closeout' : 'due_settle';
      rows.push({ id: p._id, ts: p._creationTime, kind, actor: p.userId, amount: -p.amount, label: labelForPayout(p, nameOf) });
    }
    for (const d of dues)
      rows.push({ id: d._id, ts: d._creationTime, kind: 'due_created', actor: d.debtor, amount: 0, label: `${nameOf(d.debtor)} owes ${nameOf(d.creditor)}` });
    for (const a of activity)
      if (a.kind === 'join')
        rows.push({ id: a._id, ts: a._creationTime, kind: 'event', actor: a.actor, amount: 0, label: `${nameOf(a.actor)} ${a.text}` });

    return foldLedger(rows);
  },
});

function labelForPayout(p: Doc<'payouts'>, nameOf: (id: Id<'users'>) => string): string {
  const who = nameOf(p.userId);
  if (p.kind === 'withdrawal') return `${who} withdrew`;
  if (p.kind === 'closeout') return `${who} paid out at close`;
  return `${who} claimed`;
}

async function namer(ctx: QueryCtx, ids: Id<'users'>[]) {
  const uniq = [...new Set(ids)];
  const names: Record<string, string> = {};
  for (const id of uniq) names[id] = (await ctx.db.get(id))?.displayName ?? 'Someone';
  return (id: Id<'users'>) => names[id] ?? 'Someone';
}
