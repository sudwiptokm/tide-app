import { query } from './_generated/server';
import type { Doc, Id } from './_generated/dataModel';
import { requireUser } from './users';
import { round2 } from './lib/settle';

/**
 * A derived notification feed (no stored notifications table) — surfaces the
 * signals the design shows: a low kitty, transfers waiting to settle, and recent
 * trip activity. Aggregated across every trip the user belongs to.
 */

type Accent = 'terracotta' | 'sage' | 'dusk' | 'neutral';

export type NotifItem = {
  id: string;
  kind: 'low' | 'settle' | 'activity';
  accent: Accent;
  glyph: 'wave' | 'up' | null;
  title: string;
  sub: string;
  createdAt: number;
  avatar: { initials: string; color: string } | null;
};

function whole(currency: string, n: number): string {
  return `${currency}${Math.round(n).toLocaleString('en-GB')}`;
}
function exact(currency: string, n: number): string {
  return `${currency}${n.toFixed(2)}`;
}

export const feed = query({
  args: {},
  handler: async (ctx): Promise<NotifItem[]> => {
    const user = await requireUser(ctx);

    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .collect();

    const items: NotifItem[] = [];

    for (const ms of memberships) {
      const trip = await ctx.db.get(ms.tripId);
      if (!trip) continue;
      const cur = trip.currency;

      const expenses = await ctx.db
        .query('expenses')
        .withIndex('by_trip', (q) => q.eq('tripId', trip._id))
        .collect();
      const contributions = await ctx.db
        .query('contributions')
        .withIndex('by_trip', (q) => q.eq('tripId', trip._id))
        .collect();

      const collected = round2(contributions.reduce((a, c) => a + c.amount, 0));
      const spent = round2(expenses.reduce((a, e) => a + e.amount, 0));
      const remaining = round2(collected - spent);

      // 1 · low kitty
      if (collected > 0 && remaining / collected < 0.2) {
        items.push({
          id: `low-${trip._id}`,
          kind: 'low',
          accent: 'terracotta',
          glyph: 'wave',
          title: `The ${trip.name} kitty is running low`,
          sub: `${whole(cur, remaining)} left of ${whole(cur, collected)} · consider topping up`,
          createdAt: trip._creationTime,
          avatar: null,
        });
      }

      // 2 · transfers waiting on this user
      const transfers = await ctx.db
        .query('transfers')
        .withIndex('by_trip', (q) => q.eq('tripId', trip._id))
        .collect();
      const pending = transfers.filter(
        (t) => t.status === 'pending' && (t.from === user._id || t.to === user._id),
      );
      if (pending.length > 0) {
        const legs = await Promise.all(
          pending.slice(0, 2).map(async (t) => {
            const personId = (t.direction === 'in' ? t.from : t.to) as Id<'users'>;
            const p = await ctx.db.get(personId);
            const name = p?.displayName ?? 'someone';
            return t.direction === 'in' ? `${name} → kitty` : `kitty → ${name}`;
          }),
        );
        items.push({
          id: `settle-${trip._id}`,
          kind: 'settle',
          accent: 'sage',
          glyph: 'up',
          title: `You have ${pending.length} transfer${pending.length === 1 ? '' : 's'} to settle`,
          sub: legs.join(' · '),
          createdAt: trip._creationTime + 1,
          avatar: null,
        });
      }

      // 3 · recent activity (logged costs / contributions)
      const recent = await ctx.db
        .query('activity')
        .withIndex('by_trip', (q) => q.eq('tripId', trip._id))
        .order('desc')
        .take(4);
      for (const a of recent) {
        if (a.kind !== 'expense' && a.kind !== 'contrib') continue;
        const actor = await ctx.db.get(a.actor);
        items.push({
          id: `act-${a._id}`,
          kind: 'activity',
          accent: 'neutral',
          glyph: null,
          title: `${actor?.displayName ?? 'Someone'} ${a.text}`,
          sub: trip.name,
          createdAt: a._creationTime,
          avatar: {
            initials: actor?.initials ?? '?',
            color: actor?.avatarColor ?? '#9A978F',
          },
        });
      }
    }

    items.sort((a, b) => b.createdAt - a.createdAt);
    return items.slice(0, 30);
  },
});
