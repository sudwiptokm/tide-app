import { settlePeerToPeer, settleViaKitty } from '../settle';

/**
 * Pure-function tests for the settle-up algorithm.
 * Run with a jest-expo setup, or read as executable documentation.
 */

const NETS = [
  { userId: 'u_mara', net: 0 },
  { userId: 'u_theo', net: 42 },
  { userId: 'u_priya', net: -18.5 },
  { userId: 'u_sam', net: 6.2 },
  { userId: 'u_noor', net: -11.3 },
  { userId: 'u_iris', net: 0 },
];

describe('settleViaKitty', () => {
  it('produces one transfer per nonzero member (the mock plan)', () => {
    const plan = settleViaKitty(NETS);
    expect(plan).toHaveLength(4);
    expect(plan.filter((t) => t.direction === 'in')).toHaveLength(2); // priya, noor
    expect(plan.filter((t) => t.direction === 'out')).toHaveLength(2); // theo, sam
  });

  it('matches the fixture transfer amounts', () => {
    const plan = settleViaKitty(NETS);
    expect(plan.find((t) => t.from === 'u_priya')?.amount).toBe(18.5);
    expect(plan.find((t) => t.from === 'u_noor')?.amount).toBe(11.3);
    expect(plan.find((t) => t.to === 'u_theo')?.amount).toBe(42);
    expect(plan.find((t) => t.to === 'u_sam')?.amount).toBe(6.2);
  });

  it('returns an empty plan when everyone is even', () => {
    expect(settleViaKitty([{ userId: 'a', net: 0 }, { userId: 'b', net: 0 }])).toHaveLength(0);
  });
});

describe('settlePeerToPeer', () => {
  it('yields at most n-1 transfers', () => {
    const plan = settlePeerToPeer(NETS);
    expect(plan.length).toBeLessThanOrEqual(NETS.length - 1);
  });
});
