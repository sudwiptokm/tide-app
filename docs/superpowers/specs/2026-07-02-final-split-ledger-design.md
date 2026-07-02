# Final split — settled-trip ledger

Date: 2026-07-02

## Problem

When a trip is closed/settled there is no way to see the whole group's
positions in one place. `dues.tsx` only shows the current user's own
owe/owed and collapses to "All settled ✓" once `trip.settled` is true.
An orphaned `balances.tsx` shows live per-member nets, but nothing routes
to it and its nets go to ~0 after settlement (payouts zero them out), so
it cannot answer "who owed / got what" after the fact.

## Goal

Add a button, shown when a trip is closed, that opens a read-only screen
listing every member's final position: who owed and who got money back,
and how much. The numbers must stay meaningful after the trip is fully
settled.

## Key insight — which number to show

Live `net = contributed − share − payouts`. Payouts drive net → 0 once
settled, so net is useless for a retrospective view.

Use **`position = contributed − share`** instead (payouts excluded). This
is the amount each person was over/under their fair share of spend, and
it does not change as dues are paid. Positive = gets money back,
negative = owes.

## Backend — `convex/trips.ts`

New query `ledger`:

```
export const ledger = query({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    // requireUser + requireMembership (same guard as trips.get)
    // load trip, members, expenses, contributions
    // per member:
    //   contributed = sum contributions for member
    //   share       = sum of expense.shares[].amount for member
    //   position    = round2(contributed - share)
    // returns:
    //   currency
    //   spent, collected, perHead = round2(spent / max(members,1))
    //   members: [{ userId, displayName, initials, avatarColor,
    //               imageUrl, role, contributed, share, position }]
    //             sorted by position desc (receivers first)
  },
});
```

Reuses existing `membersOf`, `round2` (from `./lib/money`). Does NOT reuse
`computeNets` because that subtracts payouts; share math is inlined (same
loop shape as `computeNets` minus the payout term). No schema change.

## Screen — `src/app/trip/[id]/ledger.tsx`

Read-only. No mutations, no CTA.

Layout (follows `balances.tsx` / `recap.tsx` conventions):

- Header: `BackButton` + title **"Final split"**.
- Status pill: "Settled · everyone even" when `trip.settled`, else
  "Trip closed · settling up".
- Summary card (row of stat cells): Total spent · Collected · Per person
  (`perHead`), formatted with `money()`.
- Per-member list, one row each:
  - `Avatar` (initials/color/imageUrl, treasurer crown as in balances).
  - Name (+ 👑 for treasurer).
  - Sub-line: `paid {contributed} · share {share}` in muted meta.
  - Right: signed amount — `+{position}` sage if > EPS,
    `−{|position|}` terracotta if < −EPS, `£0 · even` dim otherwise.
  - Thin proportional bar reusing the balances bar style
    (fill width = |position| / maxMag; receivers fill right, owers left).
- `EPS = 0.005` for even detection (same as balances).

Loading state mirrors other trip screens (BackButton + "Loading…").

## Entry point — `src/app/trip/[id]/index.tsx`

Add one `QuickAction` tile to the existing quick-action grid, rendered
only when `status === 'closed'`:

- label "Final split"
- icon: `Scale` (lucide, already imported in index.tsx)
- bg `colors.duskBg`
- onPress → `router.push(\`/trip/${id}/ledger\`)`

The tile sits alongside Members / Cash out. Add-expense / Contribute
tiles remain gated to `status !== 'closed'` (unchanged).

## Out of scope

- `balances.tsx` and `recap.tsx` remain orphaned; not touched.
- No PDF/CSV export of the ledger.
- No changes to dues/cash-out/close flows.

## Testing

- Unit: `position` math — over-payer positive, under-payer negative,
  even member ~0; sum of positions ≈ 0 across group.
- Manual: close a trip mid-settlement → tile appears → ledger shows
  non-zero positions summing to zero. Fully settle → positions unchanged
  (still meaningful), pill flips to "everyone even".
- Manual: open (non-closed) trip → tile absent.
