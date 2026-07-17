import { v } from 'convex/values';
import { internal } from './_generated/api';
import { mutation, query, type QueryCtx } from './_generated/server';
import type { Id } from './_generated/dataModel';
import { requireUser } from './users';
import { computeNets, membersOf } from './trips';
import { round2 } from './lib/money';
import { computeCloseout } from './lib/closeout';

const EPS = 0.005;

async function loadFinance(ctx: QueryCtx, tripId: Id<'trips'>) {
  const members = await membersOf(ctx, tripId);
  const expenses = await ctx.db.query('expenses').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect();
  const contributions = await ctx.db.query('contributions').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect();
  const payouts = await ctx.db.query('payouts').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect();
  const nets = computeNets(members, expenses, contributions, payouts);
  const collected = round2(contributions.reduce((a, c) => a + c.amount, 0));
  const spent = round2(expenses.reduce((a, e) => a + e.amount, 0));
  const paidOut = round2(payouts.reduce((a, p) => a + p.amount, 0));
  const potCash = round2(collected - spent - paidOut);
  return { members, nets, potCash };
}

/** Mid-trip withdrawal: a creditor pulls up to min(their net, potCash). */
export const withdraw = mutation({
  args: { tripId: v.id('trips'), amount: v.number() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error('Trip not found');
    if ((trip.status ?? (trip.settled ? 'closed' : 'open')) === 'closed') {
      throw new Error('Trip is closed — use claim to pull your dues');
    }
    const { nets, potCash } = await loadFinance(ctx, args.tripId);
    const myNet = nets[user._id] ?? 0;
    const max = round2(Math.min(myNet, potCash));
    const amount = round2(args.amount);
    if (amount <= 0) throw new Error('Amount must be positive');
    if (amount > max + EPS) throw new Error(`You can withdraw at most ${max}`);
    await ctx.db.insert('payouts', { tripId: args.tripId, userId: user._id, amount, kind: 'withdrawal' });
    await ctx.db.insert('activity', {
      tripId: args.tripId, actor: user._id, kind: 'payout',
      text: `withdrew ${trip?.currency ?? ''}${amount.toFixed(2)}`,
    });
    return amount;
  },
});

/** Close the trip: pay creditors pro-rata from pot cash, record dues for the rest. */
export const closeTrip = mutation({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error('Trip not found');
    if ((trip.status ?? (trip.settled ? 'closed' : 'open')) === 'closed') {
      throw new Error('Trip already closed');
    }
    const { members, nets, potCash } = await loadFinance(ctx, args.tripId);
    const memberNets = members.map((m) => ({ userId: m.userId as string, net: nets[m.userId] ?? 0 }));
    const { payouts, dues } = computeCloseout(memberNets, potCash);

    for (const p of payouts) {
      await ctx.db.insert('payouts', {
        tripId: args.tripId, userId: p.userId as Id<'users'>, amount: p.amount, kind: 'closeout',
      });
    }
    for (const d of dues) {
      await ctx.db.insert('dues', {
        tripId: args.tripId,
        debtor: d.debtor as Id<'users'>,
        creditor: d.creditor as Id<'users'>,
        amount: d.amount,
        debtorPaid: false,
        creditorClaimed: false,
      });
    }
    await ctx.db.patch(args.tripId, { status: 'closed', settled: dues.length === 0, closedAt: Date.now() });
    await ctx.db.insert('activity', {
      tripId: args.tripId, actor: user._id, kind: 'settle',
      text: `closed the trip · ${payouts.length} paid out, ${dues.length} dues`,
    });
    await ctx.scheduler.runAfter(0, internal.push.notifyTrip, {
      tripId: args.tripId,
      actorId: user._id,
      title: trip.name,
      body: 'Trip closed — time to settle up',
    });
    return { payouts: payouts.length, dues: dues.length };
  },
});

/** Reopen a trip — only allowed if no close-out cash has moved and no dues settled. */
export const unclose = mutation({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const dues = await ctx.db.query('dues').withIndex('by_trip', (q) => q.eq('tripId', args.tripId)).collect();
    const anySettled = dues.some((d) => d.debtorPaid || d.creditorClaimed);
    const payouts = await ctx.db.query('payouts').withIndex('by_trip', (q) => q.eq('tripId', args.tripId)).collect();
    const anyCloseout = payouts.some((p) => p.kind === 'closeout' || p.kind === 'due_settle');
    if (anySettled || anyCloseout) throw new Error('Cannot reopen: settlement already in progress');
    for (const d of dues) await ctx.db.delete(d._id);
    await ctx.db.patch(args.tripId, { status: 'open', settled: false, closedAt: undefined });
    await ctx.db.insert('activity', { tripId: args.tripId, actor: user._id, kind: 'settle', text: 'reopened the trip' });
  },
});

/** Post-close: a debtor pays their full outstanding amount back into the pot. */
export const payIn = mutation({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error('Trip not found');
    if ((trip.status ?? (trip.settled ? 'closed' : 'open')) !== 'closed') {
      throw new Error('Trip is not closed');
    }
    const dues = (await ctx.db.query('dues').withIndex('by_trip', (q) => q.eq('tripId', args.tripId)).collect())
      .filter((d) => d.debtor === user._id && !d.debtorPaid);
    const owed = round2(dues.reduce((a, d) => a + d.amount, 0));
    if (owed <= 0) throw new Error('Nothing to pay in');
    await ctx.db.insert('contributions', { tripId: args.tripId, userId: user._id, amount: owed });
    for (const d of dues) await ctx.db.patch(d._id, { debtorPaid: true });
    await maybeSettle(ctx, args.tripId);
    await ctx.db.insert('activity', {
      tripId: args.tripId, actor: user._id, kind: 'due',
      text: `paid in ${trip?.currency ?? ''}${owed.toFixed(2)}`,
    });
    return owed;
  },
});

/** Post-close: a creditor pulls up to min(their outstanding claim, potCash). */
export const claim = mutation({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error('Trip not found');
    if ((trip.status ?? (trip.settled ? 'closed' : 'open')) !== 'closed') {
      throw new Error('Trip is not closed');
    }
    const { nets, potCash } = await loadFinance(ctx, args.tripId);
    const myNet = nets[user._id] ?? 0;
    const amount = round2(Math.min(myNet, potCash));
    if (amount <= 0) throw new Error('Nothing to claim yet');
    await ctx.db.insert('payouts', { tripId: args.tripId, userId: user._id, amount, kind: 'due_settle' });
    // Mark this creditor's dues claimed by CUMULATIVE cash pulled, oldest-first.
    const myDues = (await ctx.db.query('dues').withIndex('by_trip', (q) => q.eq('tripId', args.tripId)).collect())
      .filter((d) => d.creditor === user._id)
      .sort((a, b) => a._creationTime - b._creationTime);
    const totalOwed = round2(myDues.reduce((a, d) => a + d.amount, 0));
    // cumulative cash this creditor has pulled = original owed − net remaining after this claim
    let covered = round2(totalOwed - round2(myNet - amount));
    for (const d of myDues) {
      if (d.creditorClaimed) { covered = round2(covered - d.amount); continue; }
      if (covered + EPS < d.amount) break;
      await ctx.db.patch(d._id, { creditorClaimed: true });
      covered = round2(covered - d.amount);
    }
    await maybeSettle(ctx, args.tripId);
    await ctx.db.insert('activity', {
      tripId: args.tripId, actor: user._id, kind: 'due',
      text: `claimed ${trip?.currency ?? ''}${amount.toFixed(2)}`,
    });
    return amount;
  },
});

async function maybeSettle(ctx: QueryCtx & { db: any }, tripId: Id<'trips'>) {
  const dues = await ctx.db.query('dues').withIndex('by_trip', (q: any) => q.eq('tripId', tripId)).collect();
  const allDone = dues.every((d: any) => d.debtorPaid && d.creditorClaimed);
  if (allDone) await ctx.db.patch(tripId, { settled: true });
}

/** Dues involving the current user, split into what they owe / are owed. */
export const mine = query({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const dues = await ctx.db.query('dues').withIndex('by_trip', (q) => q.eq('tripId', args.tripId)).collect();
    const owe = round2(dues.filter((d) => d.debtor === user._id && !d.debtorPaid).reduce((a, d) => a + d.amount, 0));
    const owed = round2(dues.filter((d) => d.creditor === user._id && !d.creditorClaimed).reduce((a, d) => a + d.amount, 0));
    return { owe, owed };
  },
});
