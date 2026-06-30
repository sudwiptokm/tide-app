import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { requireUser } from './users';
import { round2 as money2 } from './lib/settle';

const category = v.union(
  v.literal('Stay'),
  v.literal('Food'),
  v.literal('Travel'),
  v.literal('Activity'),
);
const splitType = v.union(v.literal('equal'), v.literal('custom'), v.literal('shares'));

export const list = query({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    return await ctx.db
      .query('expenses')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .order('desc')
      .collect();
  },
});

export const get = query({
  args: { expenseId: v.id('expenses') },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    return await ctx.db.get(args.expenseId);
  },
});

export const add = mutation({
  args: {
    tripId: v.id('trips'),
    title: v.string(),
    category,
    amount: v.number(),
    paidBy: v.id('users'),
    splitType,
    shares: v.array(v.object({ userId: v.id('users'), amount: v.number() })),
    splitNote: v.optional(v.string()),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    // Validate shares sum to the total (within a penny).
    const sum = args.shares.reduce((a, s) => a + s.amount, 0);
    if (Math.abs(money2(sum) - money2(args.amount)) > 0.01) {
      throw new Error('Split shares must sum to the total');
    }

    const id = await ctx.db.insert('expenses', {
      tripId: args.tripId,
      title: args.title,
      category: args.category,
      amount: money2(args.amount),
      paidBy: args.paidBy,
      splitType: args.splitType,
      shares: args.shares.map((s) => ({ userId: s.userId, amount: money2(s.amount) })),
      splitNote: args.splitNote,
      note: args.note,
    });
    await ctx.db.insert('activity', {
      tripId: args.tripId,
      actor: user._id,
      kind: 'expense',
      text: `logged ${args.title}`,
    });
    return id;
  },
});
