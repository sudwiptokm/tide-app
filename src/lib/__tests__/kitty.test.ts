import { perPersonFromTarget } from '../kitty';

describe('perPersonFromTarget', () => {
  it('divides the target evenly across members', () => {
    expect(perPersonFromTarget(1800, 6)).toBe(300);
  });

  it('rounds to 2 decimals', () => {
    expect(perPersonFromTarget(100, 3)).toBe(33.33);
  });

  it('returns 0 when memberCount is 0 (no divide-by-zero)', () => {
    expect(perPersonFromTarget(1800, 0)).toBe(0);
  });
});
