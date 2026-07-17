import { v } from 'convex/values';
import { internal } from './_generated/api';
import { mutation, query } from './_generated/server';
import { requireUser } from './users';
import { round2 as money2 } from './lib/money';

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

// Short-lived signed URL the client POSTs the receipt image to.
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

// Resolve a stored receipt to a viewable URL (null if missing).
export const receiptUrl = query({
  args: { receiptId: v.id('_storage') },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    return await ctx.storage.getUrl(args.receiptId);
  },
});

// All expenses in a trip that have a receipt, with resolved image URLs.
export const withReceipts = query({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    const expenses = await ctx.db
      .query('expenses')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .order('desc')
      .collect();
    const withReceipt = expenses.filter((e) => e.receiptId);
    return await Promise.all(
      withReceipt.map(async (e) => ({
        expenseId: e._id,
        title: e.title,
        amount: e.amount,
        url: await ctx.storage.getUrl(e.receiptId!),
      })),
    );
  },
});

// Attach (or replace) a receipt on an existing expense.
export const setReceipt = mutation({
  args: { expenseId: v.id('expenses'), receiptId: v.id('_storage') },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    const expense = await ctx.db.get(args.expenseId);
    if (!expense) throw new Error('Expense not found');
    if (expense.receiptId) await ctx.storage.delete(expense.receiptId);
    await ctx.db.patch(args.expenseId, { receiptId: args.receiptId });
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
    receiptId: v.optional(v.id('_storage')),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error('Trip not found');
    if ((trip.status ?? (trip.settled ? 'closed' : 'open')) === 'closed') {
      throw new Error('Trip is closed');
    }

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
      receiptId: args.receiptId,
    });
    await ctx.db.insert('activity', {
      tripId: args.tripId,
      actor: user._id,
      kind: 'expense',
      text: `logged ${args.title}`,
    });
    await ctx.scheduler.runAfter(0, internal.push.notifyTrip, {
      tripId: args.tripId,
      actorId: user._id,
      title: trip.name,
      body: `${user.displayName} added ${trip.currency}${money2(args.amount).toFixed(2)} · ${args.title}`,
    });
    return id;
  },
});

export const update = mutation({
  args: {
    expenseId: v.id('expenses'),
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

    const expense = await ctx.db.get(args.expenseId);
    if (!expense) throw new Error('Expense not found');
    const trip = await ctx.db.get(expense.tripId);
    if (!trip) throw new Error('Trip not found');
    if ((trip.status ?? (trip.settled ? 'closed' : 'open')) === 'closed') {
      throw new Error('Trip is closed');
    }

    const membership = await ctx.db
      .query('memberships')
      .withIndex('by_trip_user', (q) => q.eq('tripId', expense.tripId).eq('userId', user._id))
      .unique();
    if (user._id !== expense.paidBy && membership?.role !== 'treasurer') {
      throw new Error('Not allowed to edit this expense');
    }

    const sum = args.shares.reduce((a, s) => a + s.amount, 0);
    if (Math.abs(money2(sum) - money2(args.amount)) > 0.01) {
      throw new Error('Split shares must sum to the total');
    }

    await ctx.db.patch(args.expenseId, {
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
      tripId: expense.tripId,
      actor: user._id,
      kind: 'expense',
      text: `edited ${args.title}`,
    });
  },
});

export const remove = mutation({
  args: { expenseId: v.id('expenses') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const expense = await ctx.db.get(args.expenseId);
    if (!expense) throw new Error('Expense not found');
    const trip = await ctx.db.get(expense.tripId);
    if (!trip) throw new Error('Trip not found');
    if ((trip.status ?? (trip.settled ? 'closed' : 'open')) === 'closed') {
      throw new Error('Trip is closed');
    }

    const membership = await ctx.db
      .query('memberships')
      .withIndex('by_trip_user', (q) => q.eq('tripId', expense.tripId).eq('userId', user._id))
      .unique();
    if (user._id !== expense.paidBy && membership?.role !== 'treasurer') {
      throw new Error('Not allowed to delete this expense');
    }

    if (expense.receiptId) await ctx.storage.delete(expense.receiptId);
    await ctx.db.delete(args.expenseId);

    await ctx.db.insert('activity', {
      tripId: expense.tripId,
      actor: user._id,
      kind: 'expense',
      text: `removed ${expense.title}`,
    });
  },
});
