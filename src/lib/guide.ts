/** Pure gate for the home usage-guide banner. */
export function shouldShowGuideBanner(
  trips: readonly unknown[] | undefined,
  me: { guideBannerDismissed?: boolean } | null | undefined,
): boolean {
  if (trips === undefined || me == null) return false; // still loading
  if (me.guideBannerDismissed === true) return false;
  return trips.length === 0;
}
