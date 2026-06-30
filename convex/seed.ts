import { mutation } from './_generated/server';
import { requireUser } from './users';
import { initialsOf } from './users';
import type { Id } from './_generated/dataModel';

/**
 * Seed the "Lisbon, slowly" demo trip for the current user (as treasurer),
 * with 5 ghost co-travellers, the sample expenses/contributions, and activity.
 * Idempotent: no-op if the user already owns a Lisbon trip.
 */
export const lisbon = mutation({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);

    const existing = (
      await ctx.db.query('trips').collect()
    ).find((t) => t.createdBy === me._id && t.name === 'Lisbon, slowly');
    if (existing) return existing._id;

    const tripId = await ctx.db.insert('trips', {
      name: 'Lisbon, slowly',
      currency: '£',
      kittyTarget: 1800,
      perPersonTarget: 300,
      createdBy: me._id,
      inviteCode: 'LISBON',
      settled: false,
    });

    // me = treasurer (Mara-equivalent)
    await ctx.db.insert('memberships', {
      tripId,
      userId: me._id,
      role: 'treasurer',
      displayName: me.displayName,
      initials: me.initials,
      avatarColor: me.avatarColor,
      imageUrl: me.imageUrl,
      payHandle: me.payHandle,
    });

    const ghosts = [
      { name: 'Theo', color: '#4F7E63', handle: '@theo' },
      { name: 'Priya', color: '#5E739A', handle: '@priya' },
      { name: 'Sam', color: '#9A6E94', handle: '@sam' },
      { name: 'Noor', color: '#B68F38', handle: '@noor' },
      { name: 'Iris', color: '#5E908A', handle: '@iris' },
    ];

    const ids: Record<string, Id<'users'>> = { Mara: me._id };
    for (const g of ghosts) {
      const uid = await ctx.db.insert('users', {
        tokenIdentifier: `ghost_${g.name.toLowerCase()}_${tripId}`,
        displayName: g.name,
        initials: initialsOf(g.name),
        avatarColor: g.color,
        payHandle: g.handle,
      });
      ids[g.name] = uid;
      await ctx.db.insert('memberships', {
        tripId,
        userId: uid,
        role: 'member',
        displayName: g.name,
        initials: initialsOf(g.name),
        avatarColor: g.color,
        payHandle: g.handle,
      });
    }

    // everyone chips in £300
    for (const name of Object.keys(ids)) {
      await ctx.db.insert('contributions', { tripId, userId: ids[name], amount: 300 });
    }

    const six = [ids.Mara, ids.Theo, ids.Priya, ids.Sam, ids.Noor, ids.Iris];
    const equal = (amount: number, n: number) => {
      const per = Math.round((amount / n) * 100) / 100;
      return six.slice(0, n).map((userId) => ({ userId, amount: per }));
    };

    const expenses = [
      { title: 'Casa Alfama · 5 nights', category: 'Stay' as const, amount: 620, paidBy: ids.Mara, splitType: 'equal' as const, shares: equal(620, 6), splitNote: 'Split equally · 6' },
      { title: 'Fado night tickets', category: 'Activity' as const, amount: 96, paidBy: ids.Priya, splitType: 'custom' as const, shares: equal(96, 5), splitNote: 'Custom · 5 people' },
      { title: 'Time Out Market', category: 'Food' as const, amount: 132.5, paidBy: ids.Priya, splitType: 'custom' as const, shares: equal(132.5, 6), splitNote: 'Custom split' },
      { title: 'Trams & taxis', category: 'Travel' as const, amount: 48, paidBy: ids.Theo, splitType: 'equal' as const, shares: equal(48, 6), splitNote: 'Split equally · 6' },
      { title: 'Surf lesson, Carcavelos', category: 'Activity' as const, amount: 210, paidBy: ids.Sam, splitType: 'shares' as const, shares: equal(210, 6), splitNote: 'By shares' },
      { title: 'Pastéis de Belém', category: 'Food' as const, amount: 18.9, paidBy: ids.Iris, splitType: 'equal' as const, shares: equal(18.9, 6), splitNote: 'Split equally · 6' },
    ];
    for (const e of expenses) await ctx.db.insert('expenses', { tripId, ...e });

    await ctx.db.insert('activity', { tripId, actor: ids.Iris, kind: 'join', text: 'joined the trip' });
    await ctx.db.insert('activity', { tripId, actor: ids.Theo, kind: 'contrib', text: 'contributed £300.00' });
    await ctx.db.insert('activity', { tripId, actor: ids.Mara, kind: 'expense', text: 'logged Casa Alfama · £620.00' });

    return tripId;
  },
});
