import { v } from 'convex/values';
import { internalAction, internalQuery } from './_generated/server';
import { internal } from './_generated/api';
import { buildExpoPushMessages } from './lib/pushMessages';

/** Push tokens of every member of the trip except the actor. */
export const recipientTokens = internalQuery({
  args: { tripId: v.id('trips'), exceptUserId: v.id('users') },
  handler: async (ctx, args): Promise<string[]> => {
    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .collect();
    const tokens: string[] = [];
    for (const m of memberships) {
      if (m.userId === args.exceptUserId) continue;
      const user = await ctx.db.get(m.userId);
      if (user?.pushToken) tokens.push(user.pushToken);
    }
    return tokens;
  },
});

/** Fire-and-forget: send an Expo push to a trip's other members. Never throws. */
export const notifyTrip = internalAction({
  args: {
    tripId: v.id('trips'),
    actorId: v.id('users'),
    title: v.string(),
    body: v.string(),
  },
  handler: async (ctx, args) => {
    const tokens = await ctx.runQuery(internal.push.recipientTokens, {
      tripId: args.tripId,
      exceptUserId: args.actorId,
    });
    if (tokens.length === 0) return;

    const messages = buildExpoPushMessages(tokens, args.title, args.body);
    try {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(messages),
      });
    } catch {
      // Expired/invalid tokens or a transient network error must never break
      // the scheduler run — the originating mutation has already committed.
    }
  },
});
