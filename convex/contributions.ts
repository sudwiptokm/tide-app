import { v } from 'convex/values';
import { internal } from './_generated/api';
import { mutation, query } from './_generated/server';
import { requireUser } from './users';
import { round2 } from './lib/money';

export const list = query({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    return await ctx.db
      .query('contributions')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .order('desc')
      .collect();
  },
});

export const add = mutation({
  args: { tripId: v.id('trips'), userId: v.id('users'), amount: v.number() },
  handler: async (ctx, args) => {
    const actor = await requireUser(ctx);
    if (args.amount <= 0) throw new Error('Amount must be positive');

    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error('Trip not found');
    if ((trip.status ?? (trip.settled ? 'closed' : 'open')) === 'closed') {
      throw new Error('Trip is closed');
    }

    const id = await ctx.db.insert('contributions', {
      tripId: args.tripId,
      userId: args.userId,
      amount: round2(args.amount),
    });

    await ctx.db.insert('activity', {
      tripId: args.tripId,
      actor: actor._id,
      kind: 'contrib',
      text: `contributed ${trip?.currency ?? ''}${round2(args.amount).toFixed(2)}`,
    });
    await ctx.scheduler.runAfter(0, internal.push.notifyTrip, {
      tripId: args.tripId,
      actorId: actor._id,
      title: trip?.name ?? 'Your trip',
      body: `${actor.displayName} topped up the kitty · ${trip?.currency ?? ''}${round2(args.amount).toFixed(2)}`,
    });
    return id;
  },
});
