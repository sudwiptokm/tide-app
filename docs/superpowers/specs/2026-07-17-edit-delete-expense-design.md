# Edit / delete expense — design

**Date:** 2026-07-17
**Goal:** Close a real correctness gap — an expense can't currently be changed or removed once
logged (the Edit/Delete buttons are dead stubs, no backend mutation exists). Let the payer or the
treasurer fix or remove an expense while the trip is open.

## Summary

Two new Convex mutations (`expenses.update`, `expenses.remove`) with a payer-or-treasurer +
open-trip guard. The existing add-expense form is reused in an "edit mode" (seeded from the
expense, submits to `update`). The expense detail screen wires its Edit and Delete buttons, gated
by a shared permission predicate that also runs server-side. Editing after a trip closes is
blocked to protect settled dues.

Non-goals (YAGNI): edit history / audit trail, partial-field edits, editing after close, undo,
changing an expense on a closed trip.

## Permission rule

A user may edit/delete an expense when they are **the expense's `paidBy`** OR **the trip's
treasurer**. Pure predicate, used to gate the UI and mirrored in both mutations:

`src/lib/expensePerms.ts` (new):
```ts
export function canEditExpense(
  currentUserId: string | undefined,
  expensePaidBy: string,
  treasurerUserId: string | undefined,
): boolean {
  if (!currentUserId) return false;
  return currentUserId === expensePaidBy || currentUserId === treasurerUserId;
}
```

Unit-tested (payer yes, treasurer yes, other no, undefined current no).

## Backend — `convex/expenses.ts`

Both mutations follow the existing `add` conventions (`requireUser`, `money2`, open-trip guard,
activity log). Treasurer is resolved via the `memberships` `by_trip_user` index (role check),
mirroring `convex/trips.ts:105`.

### `update`
```
args: {
  expenseId, title, category, amount, paidBy, splitType,
  shares: [{ userId, amount }], splitNote?, note?
}   // no tripId — derived from the loaded expense
```
Handler:
1. `user = requireUser`. Load expense (throw if missing). Load its trip.
2. **Open guard:** `status === 'closed'` → throw `'Trip is closed'`.
3. **Permission:** look up the caller's membership (`by_trip_user`); allow only if
   `user._id === expense.paidBy` (the *existing* payer) OR `membership.role === 'treasurer'`.
   Otherwise throw `'Not allowed to edit this expense'`.
4. **Validate:** shares sum within a penny of `amount` (reuse `add`'s check) → throw on mismatch.
5. `ctx.db.patch(expenseId, { title, category, amount: money2(amount), paidBy, splitType,
   shares: shares.map(money2), splitNote, note })`.
6. Activity: `kind: 'expense'`, text `edited {title}`.

### `remove`
```
args: { expenseId }
```
Handler:
1. `requireUser`, load expense + trip.
2. Open guard + same payer/treasurer permission check.
3. If `expense.receiptId`, `await ctx.storage.delete(expense.receiptId)` (no orphaned file —
   same call already used at `expenses.ts:81`).
4. `ctx.db.delete(expenseId)`.
5. Activity: `kind: 'expense'`, text `removed {expense.title}`.

Derived balances (net/spent/remaining) are computed on read from the expenses list, so no
recompute step is needed — they update automatically.

## Edit UI — reuse the form (`src/app/add/expense.tsx`)

Add an optional `expenseId` search param. When present → **edit mode**:
- Load the expense (`api.expenses.get`) and seed form state from it once loaded: `title`,
  `amountStr` from `amount`, `category`, `paidBy`, `included` = `shares.map(s => s.userId)`,
  `mode` from `splitType` (`equal → equal`, else `custom`), and `custom` = per-user amounts from
  `shares` when not equal.
- Header/title reads "Edit expense"; save button reads "Save changes".
- On submit, call `expenses.update({ expenseId, … })` instead of `expenses.add`.
- All other form behavior (validation, split math, over-pot warning) is unchanged and shared.

One form, two modes — avoids duplicating the split UI.

## Detail screen wiring — `src/app/expense/[id].tsx`

- The screen already has `expense` (`expenses.get`) and `data` (`trips.get`, which returns
  `members` with `role` and `currentUserId`).
- Compute `treasurerUserId = data.members.find(m => m.role === 'treasurer')?.userId` and
  `canEdit = trip is open && canEditExpense(data.currentUserId, expense.paidBy, treasurerUserId)`.
- If `!canEdit` → **hide both** the Delete and Edit buttons (row not rendered).
- **Edit** button → `router.push('/add/expense?expenseId=<id>&tripId=<expense.tripId>')`.
- **Delete** button → `Alert.alert('Delete expense?', …, [Cancel, { text: 'Delete',
  style: 'destructive', onPress }])`; on confirm call `expenses.remove({ expenseId })` then
  `router.back()`.

## Error handling

- Mutations throw on closed trip, missing expense, permission failure, or unbalanced shares. The
  UI already surfaces mutation errors via its existing try/catch + `Alert`/inline patterns; the
  Delete flow wraps `remove` in try/catch and shows an alert on failure.
- Client gating hides the buttons for non-payers/non-treasurers; the server checks are the real
  enforcement (never trust the client).

## Testing

- `src/lib/__tests__/expensePerms.test.ts`:
  - payer → true; treasurer → true; unrelated member → false; `undefined` current user → false;
    payer who is also not treasurer still true; treasurer editing someone else's expense true.
- Manual:
  - Payer edits amount/split → save → detail + trip balances reflect the change.
  - Treasurer edits/deletes another member's expense → works.
  - Non-payer, non-treasurer → no Edit/Delete buttons; calling the mutation directly rejects.
  - Delete shows a confirm; confirming removes the row and returns to the trip; a receipt file is
    cleaned up.
  - Closed trip → buttons hidden and mutations reject.

## Verification notes (checked against the codebase)

- Only `expenses.add` exists today; Edit/Delete buttons in `expense/[id].tsx` have no `onPress`.
- `activity.kind` union already includes `'expense'` — reused for edit/remove, no schema change.
- `ctx.storage.delete(receiptId)` is already used at `convex/expenses.ts:81`.
- Treasurer role lives on `memberships` (`by_trip_user` index; role check at `trips.ts:105`).
- `trips.get` returns `members` (each with `role`, `userId`) and `currentUserId`, so the detail
  screen can gate without an extra query.

## Files touched

- `convex/expenses.ts` — add `update` + `remove` mutations.
- `src/lib/expensePerms.ts` — new, `canEditExpense` predicate.
- `src/lib/__tests__/expensePerms.test.ts` — new, predicate tests.
- `src/app/add/expense.tsx` — edit mode (seed + update).
- `src/app/expense/[id].tsx` — wire + gate Edit/Delete.
