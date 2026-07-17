import { v } from 'convex/values';
import { mutation } from './_generated/server';
import { requireUser } from './users';

/**
 * Record a feedback prompt response and mark the prompt as seen so it never
 * fires again for this user. Insert + flag happen in one mutation.
 */
export const submit = mutation({
  args: {
    sentiment: v.union(v.literal('happy'), v.literal('unhappy')),
    message: v.optional(v.string()),
    tripId: v.optional(v.id('trips')),
    appVersion: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await ctx.db.insert('feedback', {
      userId: user._id,
      tripId: args.tripId,
      sentiment: args.sentiment,
      message: args.message,
      appVersion: args.appVersion,
    });
    await ctx.db.patch(user._id, { feedbackPromptSeen: true });
  },
});
