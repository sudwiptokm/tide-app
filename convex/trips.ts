import { v } from 'convex/values';
import { internal } from './_generated/api';
import { mutation, query, type QueryCtx } from './_generated/server';
import type { Doc, Id } from './_generated/dataModel';
import { requireUser } from './users';
import { round2 } from './lib/money';

const currency = v.union(v.literal('£'), v.literal('$'), v.literal('€'));

function makeInviteCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return s;
}

/** Throw unless the user is a member of the trip; returns their membership. */
async function requireMembership(ctx: QueryCtx, tripId: Id<'trips'>, userId: Id<'users'>) {
  const m = await ctx.db
    .query('memberships')
    .withIndex('by_trip_user', (q) => q.eq('tripId', tripId).eq('userId', userId))
    .unique();
  if (!m) throw new Error('Not a member of this trip');
  return m;
}

export const create = mutation({
  args: {
    name: v.string(),
    currency,
    kittyTarget: v.number(),
    perPersonTarget: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const tripId = await ctx.db.insert('trips', {
      name: args.name,
      currency: args.currency,
      kittyTarget: args.kittyTarget,
      perPersonTarget: args.perPersonTarget,
      createdBy: user._id,
      inviteCode: makeInviteCode(),
      settled: false,
    });
    await ctx.db.insert('memberships', {
      tripId,
      userId: user._id,
      role: 'treasurer',
      displayName: user.displayName,
      initials: user.initials,
      avatarColor: user.avatarColor,
      imageUrl: user.imageUrl,
      payHandle: user.payHandle,
    });
    await ctx.db.insert('activity', { tripId, actor: user._id, kind: 'join', text: 'created the trip' });
    return tripId;
  },
});

export const join = mutation({
  args: { inviteCode: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const trip = await ctx.db
      .query('trips')
      .withIndex('by_invite', (q) => q.eq('inviteCode', args.inviteCode.toUpperCase()))
      .unique();
    if (!trip) throw new Error('No trip with that code');

    const existing = await ctx.db
      .query('memberships')
      .withIndex('by_trip_user', (q) => q.eq('tripId', trip._id).eq('userId', user._id))
      .unique();
    if (existing) return trip._id;

    await ctx.db.insert('memberships', {
      tripId: trip._id,
      userId: user._id,
      role: 'member',
      displayName: user.displayName,
      initials: user.initials,
      avatarColor: user.avatarColor,
      imageUrl: user.imageUrl,
      payHandle: user.payHandle,
    });
    const memberCount = (await membersOf(ctx, trip._id)).length;
    await ctx.db.patch(trip._id, {
      perPersonTarget: round2(trip.kittyTarget / memberCount),
    });
    await ctx.db.insert('activity', {
      tripId: trip._id,
      actor: user._id,
      kind: 'join',
      text: 'joined the trip',
    });
    await ctx.scheduler.runAfter(0, internal.push.notifyTrip, {
      tripId: trip._id,
      actorId: user._id,
      title: trip.name,
      body: `${user.displayName} joined ${trip.name}`,
    });
    return trip._id;
  },
});

/** Update the trip's kitty target; recomputes the per-person split. Treasurer-only. */
export const updateKittyTarget = mutation({
  args: { tripId: v.id('trips'), kittyTarget: v.number() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const membership = await requireMembership(ctx, args.tripId, user._id);
    if (membership.role !== 'treasurer') {
      throw new Error('Only the treasurer can edit the kitty target');
    }
    if (args.kittyTarget <= 0) {
      throw new Error('Target must be positive');
    }
    const memberCount = (await membersOf(ctx, args.tripId)).length;
    await ctx.db.patch(args.tripId, {
      kittyTarget: args.kittyTarget,
      perPersonTarget: round2(args.kittyTarget / memberCount),
    });
  },
});

/** Lightweight invite preview for the Join-trip accept screen (by code). */
export const preview = query({
  args: { inviteCode: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const code = args.inviteCode.trim().toUpperCase();
    if (!code) return null;

    const trip = await ctx.db
      .query('trips')
      .withIndex('by_invite', (q) => q.eq('inviteCode', code))
      .unique();
    if (!trip) return null;

    const members = await membersOf(ctx, trip._id);
    const inviter = await ctx.db.get(trip.createdBy);
    const alreadyMember = members.some((m) => m.userId === user._id);

    return {
      tripId: trip._id,
      name: trip.name,
      currency: trip.currency,
      buyIn: trip.perPersonTarget,
      status: trip.settled ? ('Settled' as const) : ('Active' as const),
      inviterName: inviter?.displayName ?? 'A friend',
      memberCount: members.length,
      members: members.map((m) => ({ initials: m.initials, avatarColor: m.avatarColor, imageUrl: m.imageUrl })),
      alreadyMember,
    };
  },
});

/** Trips the current user belongs to, with summary figures. */
export const myTrips = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db
      .query('users')
      .withIndex('by_token', (q) => q.eq('tokenIdentifier', identity.subject))
      .unique();
    if (!user) return [];

    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .collect();

    const trips = [];
    for (const m of memberships) {
      const trip = await ctx.db.get(m.tripId);
      if (!trip) continue;
      const { collected, spent } = await totals(ctx, trip._id);
      const roster = await membersOf(ctx, trip._id);
      trips.push({
        ...trip,
        collected,
        spent,
        remaining: round2(collected - spent),
        memberCount: roster.length,
        members: roster.map((m) => ({
          initials: m.initials,
          avatarColor: m.avatarColor,
          imageUrl: m.imageUrl,
        })),
      });
    }
    return trips;
  },
});

/** Everything the dashboard needs: trip, members (+net balances), totals. */
export const get = query({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await requireMembership(ctx, args.tripId, user._id);

    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error('Trip not found');

    const members = await membersOf(ctx, args.tripId);
    const expenses = await ctx.db
      .query('expenses')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .collect();
    const contributions = await ctx.db
      .query('contributions')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .collect();
    const payouts = await ctx.db
      .query('payouts')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .collect();

    const nets = computeNets(members, expenses, contributions, payouts);
    const collected = round2(contributions.reduce((a, c) => a + c.amount, 0));
    const spent = round2(expenses.reduce((a, e) => a + e.amount, 0));
    const paidOut = round2(payouts.reduce((a, p) => a + p.amount, 0));
    const potCash = round2(collected - spent - paidOut);
    const status = trip.status ?? (trip.settled ? 'closed' : 'open');
    const contributedBy: Record<string, number> = {};
    for (const c of contributions)
      contributedBy[c.userId] = round2((contributedBy[c.userId] ?? 0) + c.amount);
    const paidOutBy: Record<string, number> = {};
    for (const p of payouts)
      paidOutBy[p.userId] = round2((paidOutBy[p.userId] ?? 0) + p.amount);

    return {
      trip,
      currentUserId: user._id,
      members: members.map((m) => ({
        ...m,
        contributed: contributedBy[m.userId] ?? 0,
        claimed: paidOutBy[m.userId] ?? 0,
        net: nets[m.userId] ?? 0,
      })),
      collected,
      spent,
      remaining: round2(collected - spent),
      myNet: nets[user._id] ?? 0,
      potCash,
      paidOut,
      status,
    };
  },
});

// ---- shared helpers ----

export async function membersOf(ctx: QueryCtx, tripId: Id<'trips'>) {
  const memberships = await ctx.db
    .query('memberships')
    .withIndex('by_trip', (q) => q.eq('tripId', tripId))
    .collect();
  return memberships.map((m) => ({
    membershipId: m._id,
    userId: m.userId,
    role: m.role,
    displayName: m.displayName,
    initials: m.initials,
    avatarColor: m.avatarColor,
    imageUrl: m.imageUrl,
    payHandle: m.payHandle,
    contributed: 0, // filled by caller where needed
  }));
}

async function totals(ctx: QueryCtx, tripId: Id<'trips'>) {
  const expenses = await ctx.db
    .query('expenses')
    .withIndex('by_trip', (q) => q.eq('tripId', tripId))
    .collect();
  const contributions = await ctx.db
    .query('contributions')
    .withIndex('by_trip', (q) => q.eq('tripId', tripId))
    .collect();
  return {
    spent: round2(expenses.reduce((a, e) => a + e.amount, 0)),
    collected: round2(contributions.reduce((a, c) => a + c.amount, 0)),
  };
}

/** net = contributed − share − payouts. positive = still to receive. */
export function computeNets(
  members: { userId: Id<'users'> }[],
  expenses: Doc<'expenses'>[],
  contributions: Doc<'contributions'>[],
  payouts: Doc<'payouts'>[] = [],
): Record<string, number> {
  const nets: Record<string, number> = {};
  for (const m of members) {
    const contributed = contributions
      .filter((c) => c.userId === m.userId)
      .reduce((a, c) => a + c.amount, 0);
    let share = 0;
    for (const e of expenses) for (const s of e.shares) if (s.userId === m.userId) share += s.amount;
    const paidOut = payouts
      .filter((p) => p.userId === m.userId)
      .reduce((a, p) => a + p.amount, 0);
    nets[m.userId] = round2(contributed - share - paidOut);
  }
  return nets;
}
