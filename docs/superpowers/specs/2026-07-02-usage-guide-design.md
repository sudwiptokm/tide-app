# How-to-use guide + home banner

**Date:** 2026-07-02
**Status:** Approved (pending spec review)

## Goal

Teach new users how a Tide trip works, step by step, with polished UI/UX:

1. A dedicated **guide walkthrough screen** reachable from the profile ("Settings") screen.
2. A **dismissable home banner** that points new users to the guide.

## Context

- Expo Router app (`src/app`), Clerk auth + Convex data/realtime.
- Design system: `Card`, `Row`, `Screen`, `AppText`, `Button`, `BackButton`; sage/terracotta palette; Fraunces display + Figtree UI fonts; `tokens.ts` (`radius`, `fonts`).
- `src/app/onboarding.tsx` already renders 4 animated "drifting blob" slides. Its wording still says "Settle up" — **stale**. Current shipped flow is kitty-first **cash out** (dropped Settle up), per project memory. The guide reflects the current flow, not onboarding's stale copy.
- No local-storage/persistence pattern exists yet; `expo-secure-store` is installed but unused for prefs. Convex is the app's source of truth, so the dismiss flag lives on the Convex user doc (syncs across devices, matches app patterns).

## Steps taught (5)

1. **Start or join a trip** — create a fresh trip, or paste an invite code to join one.
2. **Invite your friends** — share the trip's code so everyone's in.
3. **Pool the shared kitty** — everyone chips in up front; the treasurer holds the pool, Tide tracks every contribution.
4. **Log expenses as you go** — add a cost, pick who's in, Tide splits it fairly in the background.
5. **Cash out at the end** — Tide returns what's left of the kitty and clears any dues. No awkward maths.

## Components & changes

### 1. Convex — persist dismissal

- `convex/schema.ts`: add `guideBannerDismissed: v.optional(v.boolean())` to the `users` table (optional → no backfill/migration needed; absent = not dismissed).
- `convex/users.ts`: new `dismissGuideBanner` mutation. Resolves current user via existing `requireUser(ctx)`, patches `{ guideBannerDismissed: true }`. Idempotent.
- `current` query already returns the whole user doc, so the new field is available to the client with no query change.

### 2. Shared scene module — `src/components/ui/GuideScene.tsx` (new)

- Extract the reusable animated-blob primitives currently inline in `onboarding.tsx`: `Blob`, `BlobShape`, `CoinBlob`, and the `BlobCfg`/`Pos` types (plus the small `Breathe`-style ring if needed).
- `onboarding.tsx` refactors to import these instead of defining them inline — prevents copy-paste drift between onboarding and the guide. Onboarding behavior/visuals unchanged.
- The guide screen composes its own per-step scenes from these primitives.

> Scope note: this refactor is limited to lifting shared primitives out of `onboarding.tsx`. No behavioral or visual change to onboarding. If extraction proves risky/large during implementation, fall back to the guide defining a minimal local scene set and leave onboarding untouched — the guide screen is the deliverable, the refactor is a nicety.

### 3. Guide screen — `src/app/settings/guide.tsx` (new route)

- Route: `/settings/guide` (sits beside existing `settings/notifications.tsx`, `settings/edit-profile.tsx`).
- Layout mirrors `onboarding.tsx`:
  - `BackButton` top-left (this is a pushed screen, not the pre-auth onboarding, so no "Skip").
  - Horizontal paged `ScrollView` (`pagingEnabled`), one full-width page per step.
  - Each page: animated scene (from `GuideScene`) + Fraunces title + muted body.
  - Progress dots (active dot widens, matching onboarding).
  - Bottom button: `Continue` for steps 1–4, `Done` on step 5 → `router.back()`.
- Respects `reduceMotion` from `useTheme()` (animations off when set), same as onboarding.

### 4. Profile row — `src/app/(tabs)/profile.tsx`

- In the existing `Card` holding "Default currency / Notifications / Help & about", add a `Row`:
  `<Row title="How to use Tide" chevron onPress={() => router.push('/settings/guide')} />`
  placed **above** "Help & about".

### 5. Home banner — `src/components/ui/GuideBanner.tsx` (new)

- Presentational `Card`:
  - Leading small blob/rounded icon accent (reuse a `BlobShape` or a lucide icon in a `well` circle).
  - Title `New to Tide?`, subtitle `See how it works`, trailing chevron.
  - Body press → `router.push('/settings/guide')`.
  - Trailing `✕` button (`lucide` `X`, `hitSlop`) → `onDismiss()`.
- Props: `onOpen`, `onDismiss` (screen wires these), keeping the component dumb/testable.

### 6. Home wiring — `src/app/(tabs)/index.tsx`

- Read `me.guideBannerDismissed` from the existing `me = useQuery(api.users.current)`.
- Add `const dismissGuideBanner = useMutation(api.users.dismissGuideBanner)`.
- **Visibility gate:** show banner when `trips` is loaded AND `trips.length === 0` AND `me?.guideBannerDismissed !== true`.
- Placement: directly **below the greeting header**, above the `loading / empty / list` switch, rendered only when the gate passes.
- `✕` calls the mutation (optimistic: banner hides as soon as `me` reflects the patch; Convex reactivity handles it). Guard against double-call while pending is unnecessary — mutation is idempotent.

## Data flow

```
profile Row  ──push──▶  /settings/guide (5 paged steps)  ──Done──▶ back
home banner ──push──▶  /settings/guide
home banner ──✕──▶ dismissGuideBanner mutation ─▶ users.guideBannerDismissed=true
                     └─▶ current query reactively updates ─▶ banner unmounts
gate: trips.length===0 && !guideBannerDismissed
```

## Error handling / edge cases

- `me` undefined (loading) → banner hidden (gate requires `me` present and flag falsy; treat undefined as "don't show yet" to avoid flash).
- Dismiss mutation failure → banner reappears on next render (flag never set); acceptable, user can retry. No toast needed.
- User with trips never sees the banner regardless of flag; profile guide row is always available.
- `reduceMotion` on → static scenes, no animation loops started.

## Testing

- Existing tests live in `src/lib/__tests__` (logic units). This work is UI + a trivial mutation; no pure-logic unit to add.
- Manual verification via the `run` skill:
  - Profile → "How to use Tide" opens the 5-step guide; swipe + dots + Done work.
  - Fresh account (0 trips): banner shows under greeting; tap opens guide; `✕` dismisses and it stays gone after reload.
  - Account with ≥1 trip: no banner.
  - `reduceMotion` on: guide renders static.

## Out of scope

- Changing onboarding copy (the stale "Settle up" wording) — separate concern.
- Deep-link / cold-install invite flows (tracked separately).
- Re-showing the banner via a setting once dismissed.
