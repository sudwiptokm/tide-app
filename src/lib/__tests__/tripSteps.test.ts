import { nextTripStep } from '../tripSteps';

describe('nextTripStep', () => {
  // A fully-onboarded, healthy, open trip: no nudge.
  const healthy = { status: 'open' as const, memberCount: 3, collected: 100, expenseCount: 4, remaining: 60 };

  it('returns null for a closed trip regardless of other fields', () => {
    expect(nextTripStep({ ...healthy, status: 'closed', memberCount: 1, collected: 0, expenseCount: 0, remaining: 0 })).toBeNull();
  });

  it('returns invite when the user is the only member', () => {
    expect(nextTripStep({ ...healthy, memberCount: 1 })).toBe('invite');
  });

  it('returns kitty when members exist but nothing is collected', () => {
    expect(nextTripStep({ ...healthy, memberCount: 3, collected: 0 })).toBe('kitty');
  });

  it('returns expense when funded but no expenses logged', () => {
    expect(nextTripStep({ ...healthy, collected: 100, expenseCount: 0, remaining: 100 })).toBe('expense');
  });

  it('returns settle when funded, has expenses, and kitty is below 20% left', () => {
    expect(nextTripStep({ ...healthy, collected: 100, expenseCount: 4, remaining: 15 })).toBe('settle');
  });

  it('returns settle when the kitty is overspent (negative remaining)', () => {
    expect(nextTripStep({ ...healthy, collected: 100, expenseCount: 4, remaining: -10 })).toBe('settle');
  });

  it('returns null when funded, has expenses, and kitty is healthy (>= 20%)', () => {
    expect(nextTripStep({ ...healthy, collected: 100, expenseCount: 4, remaining: 20 })).toBeNull();
  });

  it('prefers the earliest unmet step (invite over a low-kitty settle)', () => {
    expect(nextTripStep({ status: 'open', memberCount: 1, collected: 100, expenseCount: 4, remaining: 5 })).toBe('invite');
  });

  it('treats undefined status as open', () => {
    expect(nextTripStep({ memberCount: 1, collected: 0, expenseCount: 0, remaining: 0 })).toBe('invite');
  });
});
