import { shouldShowGuideBanner } from '../guide';

describe('shouldShowGuideBanner', () => {
  it('hides while data is loading (trips or user undefined)', () => {
    expect(shouldShowGuideBanner(undefined, { guideBannerDismissed: false })).toBe(false);
    expect(shouldShowGuideBanner([], undefined)).toBe(false);
  });

  it('shows when user has zero trips and has not dismissed', () => {
    expect(shouldShowGuideBanner([], { guideBannerDismissed: false })).toBe(true);
    expect(shouldShowGuideBanner([], {})).toBe(true); // absent flag = not dismissed
  });

  it('hides once the user has any trips', () => {
    expect(shouldShowGuideBanner([{ _id: 't1' }], { guideBannerDismissed: false })).toBe(false);
  });

  it('hides when dismissed', () => {
    expect(shouldShowGuideBanner([], { guideBannerDismissed: true })).toBe(false);
  });
});
