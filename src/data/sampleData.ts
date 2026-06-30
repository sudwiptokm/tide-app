import type {
  ActivityItem,
  Contribution,
  Expense,
  Member,
  Transfer,
  Trip,
} from './types';

/**
 * Seed fixture matching design_handoff_tide_app/sample-data.json — the
 * "Lisbon, slowly" trip used pixel-for-pixel throughout the mocks.
 * The viewing user ("you") is Mara, the treasurer.
 */

export const CURRENT_USER_ID = 'u_mara';

export const trip: Trip = {
  id: 'trip_lisbon',
  name: 'Lisbon, slowly',
  currency: '£',
  kittyTarget: 1800,
  perPersonTarget: 300,
  createdBy: 'u_mara',
};

/** Stored summary values (pixel-match the hero ring / sublines). */
export const tripSummary = {
  collected: 1800,
  spent: 1206.4,
  remaining: 593.6,
};

export const members: Member[] = [
  { userId: 'u_mara', displayName: 'Mara', initials: 'MA', avatarColor: '#B0623C', role: 'treasurer', contributed: 300, payHandle: '@mara' },
  { userId: 'u_theo', displayName: 'Theo', initials: 'TH', avatarColor: '#4F7E63', role: 'member', contributed: 300, payHandle: '@theo' },
  { userId: 'u_priya', displayName: 'Priya', initials: 'PR', avatarColor: '#5E739A', role: 'member', contributed: 300, payHandle: '@priya' },
  { userId: 'u_sam', displayName: 'Sam', initials: 'SA', avatarColor: '#9A6E94', role: 'member', contributed: 300, payHandle: '@sam' },
  { userId: 'u_noor', displayName: 'Noor', initials: 'NO', avatarColor: '#B68F38', role: 'member', contributed: 300, payHandle: '@noor' },
  { userId: 'u_iris', displayName: 'Iris', initials: 'IR', avatarColor: '#5E908A', role: 'member', contributed: 300, payHandle: '@iris' },
];

/** Precomputed net balances from the fixture (positive = to receive). */
export const netBalances: Record<string, number> = {
  u_mara: 0,
  u_theo: 42,
  u_priya: -18.5,
  u_sam: 6.2,
  u_noor: -11.3,
  u_iris: 0,
};

export const expenses: Expense[] = [
  { id: 'e1', tripId: 'trip_lisbon', title: 'Casa Alfama · 5 nights', category: 'Stay', amount: 620.0, paidBy: 'u_mara', splitType: 'equal', splitNote: 'Split equally · 6', day: 'Mon', shares: equalShares(620.0, 6) },
  { id: 'e2', tripId: 'trip_lisbon', title: 'Fado night tickets', category: 'Activity', amount: 96.0, paidBy: 'u_priya', splitType: 'custom', splitNote: 'Custom · 5 people', day: 'Tue', shares: equalShares(96.0, 5) },
  { id: 'e3', tripId: 'trip_lisbon', title: 'Time Out Market', category: 'Food', amount: 132.5, paidBy: 'u_priya', splitType: 'custom', splitNote: 'Custom split', day: 'Tue', shares: equalShares(132.5, 6) },
  { id: 'e4', tripId: 'trip_lisbon', title: 'Trams & taxis', category: 'Travel', amount: 48.0, paidBy: 'u_theo', splitType: 'equal', splitNote: 'Split equally · 6', day: 'Wed', shares: equalShares(48.0, 6) },
  { id: 'e5', tripId: 'trip_lisbon', title: 'Surf lesson, Carcavelos', category: 'Activity', amount: 210.0, paidBy: 'u_sam', splitType: 'shares', splitNote: 'By shares', day: 'Thu', shares: equalShares(210.0, 6) },
  { id: 'e6', tripId: 'trip_lisbon', title: 'Pastéis de Belém', category: 'Food', amount: 18.9, paidBy: 'u_iris', splitType: 'equal', splitNote: 'Split equally · 6', day: 'Fri', shares: equalShares(18.9, 6) },
];

export const contributions: Contribution[] = members.map((m, i) => ({
  id: `c${i + 1}`,
  tripId: 'trip_lisbon',
  userId: m.userId,
  amount: 300,
  when: 'Mon',
}));

export const transfers: Transfer[] = [
  { id: 't1', tripId: 'trip_lisbon', from: 'u_priya', to: 'kitty', amount: 18.5, direction: 'in', status: 'pending' },
  { id: 't2', tripId: 'trip_lisbon', from: 'u_noor', to: 'kitty', amount: 11.3, direction: 'in', status: 'paid' },
  { id: 't3', tripId: 'trip_lisbon', from: 'kitty', to: 'u_theo', amount: 42.0, direction: 'out', status: 'pending' },
  { id: 't4', tripId: 'trip_lisbon', from: 'kitty', to: 'u_sam', amount: 6.2, direction: 'out', status: 'pending' },
];

export const activity: ActivityItem[] = [
  { id: 'a1', tripId: 'trip_lisbon', actor: 'u_mara', kind: 'expense', text: 'logged Casa Alfama · £620.00', when: '2h ago' },
  { id: 'a2', tripId: 'trip_lisbon', actor: 'u_mara', kind: 'settle', text: 'marked Noor → kitty as paid', when: '3h ago' },
  { id: 'a3', tripId: 'trip_lisbon', actor: 'u_priya', kind: 'expense', text: 'logged Time Out Market', when: 'Tue' },
  { id: 'a4', tripId: 'trip_lisbon', actor: 'u_theo', kind: 'contrib', text: 'contributed £300.00', when: 'Mon' },
  { id: 'a5', tripId: 'trip_lisbon', actor: 'u_iris', kind: 'join', text: 'joined the trip', when: 'Sun' },
];

export const insights = {
  biggestContributor: 'Everyone · £300',
  perPerson: 201.07,
  weekly: [
    { label: 'Mon', amount: 620 },
    { label: 'Tue', amount: 228.5 },
    { label: 'Wed', amount: 48 },
    { label: 'Thu', amount: 210 },
    { label: 'Fri', amount: 18.9 },
    { label: 'Sat', amount: 0 },
    { label: 'Sun', amount: 0 },
  ],
};

function equalShares(amount: number, count: number) {
  const ids = members.slice(0, count).map((m) => m.userId);
  const per = Math.round((amount / count) * 100) / 100;
  return ids.map((userId) => ({ userId, amount: per }));
}

export function memberById(id: string): Member | undefined {
  return members.find((m) => m.userId === id);
}
