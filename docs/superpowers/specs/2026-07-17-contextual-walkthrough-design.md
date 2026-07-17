# Contextual walkthrough — next-step hint card — design

**Date:** 2026-07-17
**Goal:** Retention. Guide new users through the core trip flow with a single, calm
"what's next" hint card on the trip screen that auto-advances and vanishes as they act —
replacing easy-to-miss gray empty-state text.

## Summary

One hint card at the top of the trip screen shows only the earliest incomplete step for
that trip: invite → pool kitty → log expense → settle. It is pure client-side derived state
(no backend, no persistence): a predicate reads already-queried trip data and returns which
step to show, or nothing. The card auto-advances as the user completes each step and
disappears entirely once the trip is closed (or, for settle, until the kitty runs low).

Non-goals (YAGNI): per-step manual dismiss, coachmark/spotlight overlays, home-screen changes
(the existing `GuideBanner` stays as-is), new Convex tables or flags, extra animation beyond
the blob's existing drift.

## Data — no backend changes

The trip screen (`src/app/trip/[id]/index.tsx`) already queries everything needed:
- `data = useQuery(api.trips.get, { tripId })` → `{ members, collected, remaining, status, ... }`
  where `remaining = collected - spent`, `status` is `'open' | 'closed'`.
- `expenses = useQuery(api.expenses.list, { tripId })` → array.

Derived inputs for the predicate: `memberCount = members.length`,
`expenseCount = expenses.length`, plus `collected`, `remaining`, `status`.

## Predicate — `src/lib/tripSteps.ts` (new)

```ts
export type TripStep = 'invite' | 'kitty' | 'expense' | 'settle';

/**
 * The single earliest incomplete onboarding step for a trip, or null when the
 * trip needs no nudge. Pure — mirrors the derive-and-test pattern of feedback.ts.
 */
export function nextTripStep(args: {
  status?: 'open' | 'closed';
  memberCount: number;
  collected: number;
  expenseCount: number;
  remaining: number;
}): TripStep | null {
  if (args.status === 'closed') return null;
  if (args.memberCount <= 1) return 'invite';
  if (args.collected === 0) return 'kitty';
  if (args.expenseCount === 0) return 'expense';
  // Settle is not an empty-state; only nudge when the kitty is winding down
  // (<20% left) — the same "low" signal index.tsx already computes.
  if (args.collected > 0 && args.remaining / args.collected < 0.2) return 'settle';
  return null;
}
```

Priority is first-match-wins in the order above. `settle` requires `expenseCount > 0`
implicitly — the earlier `expense` guard returns first when there are zero expenses, so
control only reaches the settle check once expenses exist.

## Component — `src/components/TripNextStepCard.tsx` (new)

Reuses the `GuideBanner` visual language: `Card` + `BlobShape` + title/body + a CTA `Button`.
Takes `{ step: TripStep; tripId: Id<'trips'> }` and maps step → copy, blob palette, and route:

| step    | title                      | body                                                        | CTA label   | route                              | blob palette (c1/c2) |
|---------|----------------------------|-------------------------------------------------------------|-------------|------------------------------------|----------------------|
| invite  | Invite your friends        | Share the trip code so your group can join.                 | Invite      | `/trip/${tripId}/invite`           | `#9CC0A7`/`#5E8C72`  |
| kitty   | Pool the shared kitty      | Everyone chips in up front — add your first contribution.   | Contribute  | `/add/contribution?tripId=${tripId}` | `#F0D7BC`/`#D89F73` |
| expense | Log your first expense     | Tap to log a cost — Tide splits it across the group.        | Add expense | `/add/expense?tripId=${tripId}`    | `#A9BBD6`/`#8FA6C7`  |
| settle  | Settle up when you're ready| The kitty's running low. Close the trip to square everyone up.| Settle up | `/trip/${tripId}/close`            | `#C7A6C1`/`#B58AAE`  |

Navigation via `router.push(route)`. No dismiss control — the card is data-driven and
self-clearing. Blob colors are the existing onboarding-scene palette for visual variety.

## Placement — `src/app/trip/[id]/index.tsx`

Compute the step once, after the existing `const { trip, members, collected, spent, remaining,
... status } = data;` destructure and after `expenses` is available:

```tsx
const nextStep = expenses === undefined
  ? null
  : nextTripStep({
      status,
      memberCount: members.length,
      collected,
      expenseCount: expenses.length,
      remaining,
    });
```

Render just under the header, above the kitty ring, only when `nextStep` is set:
```tsx
{nextStep ? <TripNextStepCard step={nextStep} tripId={tripId} /> : null}
```

No hooks added (pure render-time derivation, unlike the feedback latch — this card has no
internal flow to protect, so deriving live is correct and lint-clean).

## Error handling

None needed — pure derivation over already-loaded data. If `expenses` is still loading
(`undefined`), `nextStep` is `null` and nothing renders until data arrives.

## Testing

- `src/lib/__tests__/tripSteps.test.ts` — matrix covering:
  - closed trip → `null` (regardless of other fields)
  - `memberCount <= 1` → `invite` (and that it beats later unmet steps)
  - members present, `collected === 0` → `kitty`
  - funded, `expenseCount === 0` → `expense`
  - funded + expenses + `remaining/collected < 0.2` → `settle`
  - funded + expenses + healthy kitty (`>= 0.2`) → `null`
  - `collected === 0` guard prevents divide-by-zero in the settle branch (returns `kitty` first)
- Manual: create a fresh trip → card shows invite; add a member → kitty; contribute → expense;
  log an expense → card gone; spend kitty below 20% → settle; close trip → gone.

## Files touched

- `src/lib/tripSteps.ts` — new, `nextTripStep` predicate + `TripStep` type.
- `src/lib/__tests__/tripSteps.test.ts` — new, predicate tests.
- `src/components/TripNextStepCard.tsx` — new, the hint card.
- `src/app/trip/[id]/index.tsx` — derive `nextStep`, mount the card.
