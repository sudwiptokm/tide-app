import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import type { Id } from './_generated/dataModel';
import { requireUser } from './users';
import { computeNets, membersOf } from './trips';
import { settleViaKitty } from './lib/settle';

/** The minimal kitty-routed plan for a trip (live). */
export const plan = query({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    const members = await membersOf(ctx, args.tripId);
    const expenses = await ctx.db
      .query('expenses')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .collect();
    const contributions = await ctx.db
      .query('contributions')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .collect();

    const nets = computeNets(members, expenses, contributions);
    const transfers = settleViaKitty(
      members.map((m) => ({ userId: m.userId, net: nets[m.userId] ?? 0 })),
    );
    // attach display info for each counterparty
    return transfers.map((t) => {
      const personId = (t.direction === 'in' ? t.from : t.to) as Id<'users'>;
      const m = members.find((x) => x.userId === personId);
      return { ...t, person: m ?? null };
    });
  },
});

/** Existing transfer rows (after a settle has been started). */
export const list = query({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    return await ctx.db
      .query('transfers')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .collect();
  },
});

/** Materialize the plan into pending transfer rows. */
export const start = mutation({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const members = await membersOf(ctx, args.tripId);
    const expenses = await ctx.db
      .query('expenses')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .collect();
    const contributions = await ctx.db
      .query('contributions')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .collect();

    const nets = computeNets(members, expenses, contributions);
    const transfers = settleViaKitty(
      members.map((m) => ({ userId: m.userId, net: nets[m.userId] ?? 0 })),
    );

    // clear any prior pending plan
    const old = await ctx.db
      .query('transfers')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .collect();
    for (const t of old) if (t.status === 'pending') await ctx.db.delete(t._id);

    for (const t of transfers) {
      await ctx.db.insert('transfers', {
        tripId: args.tripId,
        from: t.from as Id<'users'> | 'kitty',
        to: t.to as Id<'users'> | 'kitty',
        amount: t.amount,
        direction: t.direction,
        status: 'pending',
      });
    }
    await ctx.db.insert('activity', {
      tripId: args.tripId,
      actor: user._id,
      kind: 'settle',
      text: `started settling up · ${transfers.length} transfers`,
    });
    return transfers.length;
  },
});

export const recordPayment = mutation({
  args: { transferId: v.id('transfers'), method: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const transfer = await ctx.db.get(args.transferId);
    if (!transfer) throw new Error('Transfer not found');
    await ctx.db.patch(args.transferId, { status: 'paid', method: args.method });

    const remaining = (
      await ctx.db
        .query('transfers')
        .withIndex('by_trip', (q) => q.eq('tripId', transfer.tripId))
        .collect()
    ).filter((t) => t.status === 'pending');

    await ctx.db.insert('activity', {
      tripId: transfer.tripId,
      actor: user._id,
      kind: 'settle',
      text: `marked a transfer as paid`,
    });

    if (remaining.length === 0) {
      await ctx.db.patch(transfer.tripId, { settled: true });
    }
    return { settled: remaining.length === 0 };
  },
});
