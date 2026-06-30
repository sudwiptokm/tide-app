import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

/**
 * Tide schema — mirrors src/data/types.ts.
 * Money is stored in the trip's currency as plain numbers.
 * Derived values (net balance, spent, collected) are computed, not stored.
 */

const currency = v.union(v.literal('£'), v.literal('$'), v.literal('€'));
const role = v.union(v.literal('treasurer'), v.literal('member'));
const category = v.union(
  v.literal('Stay'),
  v.literal('Food'),
  v.literal('Travel'),
  v.literal('Activity'),
);
const splitType = v.union(v.literal('equal'), v.literal('custom'), v.literal('shares'));

export default defineSchema({
  // Clerk-authenticated users. tokenIdentifier = Clerk subject.
  users: defineTable({
    tokenIdentifier: v.string(),
    displayName: v.string(),
    email: v.optional(v.string()),
    initials: v.string(),
    avatarColor: v.string(),
    imageUrl: v.optional(v.string()),
    payHandle: v.optional(v.string()),
  }).index('by_token', ['tokenIdentifier']),

  trips: defineTable({
    name: v.string(),
    currency,
    kittyTarget: v.number(),
    perPersonTarget: v.number(),
    createdBy: v.id('users'),
    inviteCode: v.string(),
    settled: v.boolean(),
  }).index('by_invite', ['inviteCode']),

  memberships: defineTable({
    tripId: v.id('trips'),
    userId: v.id('users'),
    role,
    // denormalized display fields so we can render a roster without N user reads
    displayName: v.string(),
    initials: v.string(),
    avatarColor: v.string(),
    imageUrl: v.optional(v.string()),
    payHandle: v.optional(v.string()),
  })
    .index('by_trip', ['tripId'])
    .index('by_user', ['userId'])
    .index('by_trip_user', ['tripId', 'userId']),

  expenses: defineTable({
    tripId: v.id('trips'),
    title: v.string(),
    category,
    amount: v.number(),
    paidBy: v.id('users'),
    splitType,
    shares: v.array(v.object({ userId: v.id('users'), amount: v.number() })),
    splitNote: v.optional(v.string()),
    note: v.optional(v.string()),
  }).index('by_trip', ['tripId']),

  contributions: defineTable({
    tripId: v.id('trips'),
    userId: v.id('users'),
    amount: v.number(),
  }).index('by_trip', ['tripId']),

  transfers: defineTable({
    tripId: v.id('trips'),
    from: v.union(v.id('users'), v.literal('kitty')),
    to: v.union(v.id('users'), v.literal('kitty')),
    amount: v.number(),
    direction: v.union(v.literal('in'), v.literal('out')),
    status: v.union(v.literal('pending'), v.literal('paid')),
    method: v.optional(v.string()),
  }).index('by_trip', ['tripId']),

  activity: defineTable({
    tripId: v.id('trips'),
    actor: v.id('users'),
    kind: v.union(
      v.literal('expense'),
      v.literal('contrib'),
      v.literal('settle'),
      v.literal('join'),
    ),
    text: v.string(),
  }).index('by_trip', ['tripId']),
});
