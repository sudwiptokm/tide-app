import { v } from 'convex/values';
import { mutation, query, type QueryCtx, type MutationCtx } from './_generated/server';
import type { Doc } from './_generated/dataModel';

const PALETTE = ['#B0623C', '#4F7E63', '#5E739A', '#9A6E94', '#B68F38', '#5E908A'];

export function initialsOf(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

/** Resolve the signed-in user row, or null if unauthenticated / not yet stored. */
export async function getCurrentUser(ctx: QueryCtx | MutationCtx): Promise<Doc<'users'> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await ctx.db
    .query('users')
    .withIndex('by_token', (q) => q.eq('tokenIdentifier', identity.subject))
    .unique();
}

export async function requireUser(ctx: QueryCtx | MutationCtx): Promise<Doc<'users'>> {
  const user = await getCurrentUser(ctx);
  if (!user) throw new Error('Not authenticated');
  return user;
}

/** The current user's profile (null while signed out). */
export const current = query({
  args: {},
  handler: async (ctx) => getCurrentUser(ctx),
});

/** Upsert the Clerk identity into our users table. Call right after sign-in. */
export const store = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error('Not authenticated');

    const existing = await ctx.db
      .query('users')
      .withIndex('by_token', (q) => q.eq('tokenIdentifier', identity.subject))
      .unique();

    const name = identity.name ?? identity.nickname ?? identity.email?.split('@')[0] ?? 'Traveller';
    const imageUrl = identity.pictureUrl;
    if (existing) {
      if (
        existing.displayName !== name ||
        existing.email !== identity.email ||
        existing.imageUrl !== imageUrl
      ) {
        await ctx.db.patch(existing._id, { displayName: name, email: identity.email, imageUrl });
        // propagate to denormalized membership rows
        const memberships = await ctx.db
          .query('memberships')
          .withIndex('by_user', (q) => q.eq('userId', existing._id))
          .collect();
        for (const m of memberships) {
          await ctx.db.patch(m._id, { displayName: name, initials: initialsOf(name), imageUrl });
        }
      }
      return existing._id;
    }

    const color = PALETTE[Math.floor(Math.abs(hash(identity.subject)) % PALETTE.length)];
    return await ctx.db.insert('users', {
      tokenIdentifier: identity.subject,
      displayName: name,
      email: identity.email,
      initials: initialsOf(name),
      avatarColor: color,
      imageUrl,
    });
  },
});

/** Update editable profile fields. */
export const updateProfile = mutation({
  args: {
    displayName: v.optional(v.string()),
    avatarColor: v.optional(v.string()),
    payHandle: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error('Not authenticated');
    const user = await ctx.db
      .query('users')
      .withIndex('by_token', (q) => q.eq('tokenIdentifier', identity.subject))
      .unique();
    if (!user) throw new Error('User not found');

    const patch: Partial<Doc<'users'>> = {};
    if (args.displayName) {
      patch.displayName = args.displayName;
      patch.initials = initialsOf(args.displayName);
    }
    if (args.avatarColor) patch.avatarColor = args.avatarColor;
    if (args.payHandle !== undefined) patch.payHandle = args.payHandle;
    await ctx.db.patch(user._id, patch);

    // keep denormalized membership fields in sync
    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .collect();
    for (const m of memberships) {
      await ctx.db.patch(m._id, {
        displayName: patch.displayName ?? m.displayName,
        initials: patch.initials ?? m.initials,
        avatarColor: patch.avatarColor ?? m.avatarColor,
        payHandle: patch.payHandle ?? m.payHandle,
      });
    }
  },
});

/**
 * Delete the current user's account.
 *
 * We scrub all personal data (email, display name, avatar, pay handle) from the
 * user row and from every denormalized membership row, then unbind the row from
 * the Clerk identity so it can never be re-associated on a future sign-in. Rows
 * are kept (not hard-deleted) so shared trip ledgers and rosters still resolve —
 * the user's contributions appear as an anonymized "Former member". The caller
 * deletes the Clerk identity itself after this succeeds.
 */
export const deleteAccount = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);

    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .collect();
    for (const m of memberships) {
      await ctx.db.patch(m._id, {
        displayName: 'Former member',
        initials: '–',
        imageUrl: undefined,
        payHandle: undefined,
      });
    }

    await ctx.db.patch(user._id, {
      tokenIdentifier: `deleted:${user._id}`,
      displayName: 'Former member',
      email: undefined,
      initials: '–',
      imageUrl: undefined,
      payHandle: undefined,
    });
  },
});

/** Mark the home usage-guide banner as dismissed for the current user. */
export const dismissGuideBanner = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    await ctx.db.patch(user._id, { guideBannerDismissed: true });
  },
});

/** Mark the feedback prompt as seen without submitting (dismiss path). */
export const markFeedbackSeen = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    await ctx.db.patch(user._id, { feedbackPromptSeen: true });
  },
});

/** Store the caller's Expo push token (single device — overwrites). */
export const setPushToken = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await ctx.db.patch(user._id, { pushToken: args.token });
  },
});

/** Turn push off for the caller by clearing the stored token. */
export const clearPushToken = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    await ctx.db.patch(user._id, { pushToken: undefined });
  },
});

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h << 5) - h + s.charCodeAt(i);
  return h;
}
