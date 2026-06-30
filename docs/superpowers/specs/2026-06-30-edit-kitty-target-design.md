# Edit kitty target — design

**Date:** 2026-06-30
**Status:** Approved

## Problem

A trip's `kittyTarget` is set once during trip creation and is immutable
afterward. There is no mutation to update it and no UI to edit it. When a trip's
shared fund needs to grow (e.g. costs exceed the original goal), the group can
keep adding contributions, but the target stays fixed — so the contribution
progress bar measures against a stale goal and the "X each" labels go wrong.

This feature lets the treasurer edit a trip's kitty target after creation.

## Decisions

- **Permissions:** treasurer only (trip creator holds the `treasurer` role).
- **perPersonTarget:** auto-recomputed server-side as `kittyTarget / memberCount`.
- **Entry point:** tap the kitty ring / header on the trip detail screen.

## Components

### 1. Backend mutation — `trips.updateKittyTarget`

File: `convex/trips.ts`

```
args: { tripId: v.id('trips'), kittyTarget: v.number() }
handler:
  - user = await requireUser(ctx)
  - membership = await requireMembership(ctx, tripId, user._id)
  - if membership.role !== 'treasurer'
        throw new Error('Only the treasurer can edit the kitty target')
  - if kittyTarget <= 0
        throw new Error('Target must be positive')
  - memberCount = (await membersOf(ctx, tripId)).length
  - await ctx.db.patch(tripId, {
        kittyTarget,
        perPersonTarget: round2(kittyTarget / memberCount),
    })
```

Reuses existing helpers `requireUser`, `requireMembership`, `membersOf`,
`round2`. No new schema fields. No activity row in v1.

### 2. Frontend screen — `src/app/trip/[id]/edit-kitty.tsx`

- `useQuery(api.trips.get, { tripId })` → `{ trip, members, currentUserId }`.
- Local state `targetStr`, initialized from `trip.kittyTarget`.
- Input: reuse `Input` component (number-pad), prefilled with current target.
- Live preview line: `{money(parsedTarget / members.length, currency)} each`.
- Save button → `useMutation(api.trips.updateKittyTarget)({ tripId, kittyTarget })`
  then `router.back()`.
- Save disabled when parsed target ≤ 0.
- Backstop guard: derive treasurer status; if not treasurer, render a
  read-only message instead of the form (entry point is already gated, this is
  defense-in-depth).
- Follows the layout/components used in `src/app/trip/create.tsx` and
  `src/app/add/contribution.tsx` (Screen, Input, Button, AppText).

### 3. Entry point — `src/app/trip/[id]/index.tsx`

- Derive `isTreasurer = members.find(m => m.userId === currentUserId)?.role === 'treasurer'`.
- If treasurer: wrap the `KittyRing` (header kitty area) in a `Pressable` that
  does `router.push('/trip/${id}/edit-kitty')`.
- Non-treasurer: ring remains non-interactive (no navigation).

## Data flow

Tap ring (treasurer only) → edit screen → `updateKittyTarget` mutation patches
the trip → Convex reactivity pushes the new `kittyTarget` / `perPersonTarget`
to every subscribed screen. The contribution progress bar
(`add/contribution.tsx`, `pct = collected / kittyTarget`) and "X each" labels
update live with no extra wiring.

## Edge cases

- `memberCount` is always ≥ 1 (the creator is a member) → no divide-by-zero.
- Non-treasurer blocked at both the UI (no tap target) and the mutation (throws).
- `kittyTarget <= 0` → save disabled in UI and rejected by the mutation.

## Out of scope

- Editing trip name or currency.
- Activity-feed logging of target changes (would need a new `activity.kind`).
- Manual override of `perPersonTarget` (always derived from the new target).

## Verification

- Convex mutations require Clerk auth, so verify in the running app:
  1. As treasurer, tap kitty ring → edit screen opens.
  2. Change target, save → trip detail + contribution progress bar reflect the
     new target / per-person figure.
  3. As a non-treasurer member, confirm the ring is not tappable.
