import { v } from 'convex/values';
import { query, type QueryCtx } from './_generated/server';
import type { Doc } from './_generated/dataModel';
import { requireUser } from './users';

type EnrichedActivity = Doc<'activity'> & {
  actorName: string;
  actorInitials: string;
  actorColor: string;
};

async function enrich(ctx: QueryCtx, items: Doc<'activity'>[]): Promise<EnrichedActivity[]> {
  const out: EnrichedActivity[] = [];
  for (const a of items) {
    const actor = await ctx.db.get(a.actor);
    out.push({
      ...a,
      actorName: actor?.displayName ?? 'Someone',
      actorInitials: actor?.initials ?? '?',
      actorColor: actor?.avatarColor ?? '#9A978F',
    });
  }
  return out;
}

export const list = query({
  args: { tripId: v.optional(v.id('trips')) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    if (args.tripId) {
      const items = await ctx.db
        .query('activity')
        .withIndex('by_trip', (q) => q.eq('tripId', args.tripId!))
        .order('desc')
        .take(100);
      return await enrich(ctx, items);
    }

    // all activity across the user's trips
    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .collect();
    const all: Doc<'activity'>[] = [];
    for (const m of memberships) {
      const items = await ctx.db
        .query('activity')
        .withIndex('by_trip', (q) => q.eq('tripId', m.tripId))
        .order('desc')
        .take(50);
      all.push(...items);
    }
    all.sort((a, b) => b._creationTime - a._creationTime);
    return await enrich(ctx, all.slice(0, 100));
  },
});
