# Edit / Delete Expense Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the payer or treasurer edit or delete an expense while the trip is open, closing the gap where a logged expense can't be corrected.

**Architecture:** Two new Convex mutations (`update`, `remove`) with a payer-or-treasurer + open-trip guard mirrored from a pure `canEditExpense` predicate. The existing add-expense form is reused in an "edit mode"; the expense detail screen wires and gates its Edit/Delete buttons.

**Tech Stack:** Convex · React Native · Expo SDK 56 · expo-router · Jest (jest-expo)

**Spec:** `docs/superpowers/specs/2026-07-17-edit-delete-expense-design.md`

---

## File Structure

- `src/lib/expensePerms.ts` — CREATE: `canEditExpense` predicate.
- `src/lib/__tests__/expensePerms.test.ts` — CREATE: predicate tests.
- `convex/expenses.ts` — MODIFY: add `update` + `remove` mutations.
- `src/app/add/expense.tsx` — MODIFY: edit mode (seed from expense, submit to `update`).
- `src/app/expense/[id].tsx` — MODIFY: wire + gate Edit/Delete.

---

## Task 1: `canEditExpense` predicate (TDD)

**Files:**
- Create: `src/lib/expensePerms.ts`
- Test: `src/lib/__tests__/expensePerms.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/__tests__/expensePerms.test.ts`:

```ts
import { canEditExpense } from '../expensePerms';

describe('canEditExpense', () => {
  it('allows the payer', () => {
    expect(canEditExpense('u1', 'u1', 'u9')).toBe(true);
  });

  it('allows the treasurer', () => {
    expect(canEditExpense('u2', 'u1', 'u2')).toBe(true);
  });

  it('denies an unrelated member', () => {
    expect(canEditExpense('u3', 'u1', 'u2')).toBe(false);
  });

  it('denies when there is no current user', () => {
    expect(canEditExpense(undefined, 'u1', 'u2')).toBe(false);
  });

  it('allows the treasurer editing someone else’s expense', () => {
    expect(canEditExpense('u2', 'u1', 'u2')).toBe(true);
  });

  it('denies when treasurer is unknown and user is not the payer', () => {
    expect(canEditExpense('u3', 'u1', undefined)).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx jest src/lib/__tests__/expensePerms.test.ts`
Expected: FAIL — "Cannot find module '../expensePerms'".

- [ ] **Step 3: Write the minimal implementation**

Create `src/lib/expensePerms.ts`:

```ts
/**
 * A user may edit/delete an expense if they paid it, or they're the trip
 * treasurer. Pure — gates the UI and is mirrored server-side in
 * convex/expenses.ts (never trust the client for enforcement).
 */
export function canEditExpense(
  currentUserId: string | undefined,
  expensePaidBy: string,
  treasurerUserId: string | undefined,
): boolean {
  if (!currentUserId) return false;
  return currentUserId === expensePaidBy || currentUserId === treasurerUserId;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx jest src/lib/__tests__/expensePerms.test.ts`
Expected: PASS — 6 passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/expensePerms.ts src/lib/__tests__/expensePerms.test.ts
git commit -m "feat: canEditExpense predicate + tests"
```

---

## Task 2: Convex `update` + `remove` mutations

**Files:**
- Modify: `convex/expenses.ts`

Context: `convex/expenses.ts` already imports `mutation`, `v`, `requireUser`, the `category` and
`splitType` validators, and a `money2` rounding helper (all used by the existing `add` mutation).
Treasurer role is read from `memberships` via the `by_trip_user` index (same pattern as
`convex/trips.ts:105`). The closed-trip guard idiom is `trip.status ?? (trip.settled ? 'closed' :
'open')`.

- [ ] **Step 1: Add the `update` mutation**

Append to `convex/expenses.ts` (after the existing `add` mutation):

```ts
export const update = mutation({
  args: {
    expenseId: v.id('expenses'),
    title: v.string(),
    category,
    amount: v.number(),
    paidBy: v.id('users'),
    splitType,
    shares: v.array(v.object({ userId: v.id('users'), amount: v.number() })),
    splitNote: v.optional(v.string()),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const expense = await ctx.db.get(args.expenseId);
    if (!expense) throw new Error('Expense not found');
    const trip = await ctx.db.get(expense.tripId);
    if (!trip) throw new Error('Trip not found');
    if ((trip.status ?? (trip.settled ? 'closed' : 'open')) === 'closed') {
      throw new Error('Trip is closed');
    }

    // Payer or treasurer only (checked against the existing payer).
    const membership = await ctx.db
      .query('memberships')
      .withIndex('by_trip_user', (q) => q.eq('tripId', expense.tripId).eq('userId', user._id))
      .unique();
    if (user._id !== expense.paidBy && membership?.role !== 'treasurer') {
      throw new Error('Not allowed to edit this expense');
    }

    const sum = args.shares.reduce((a, s) => a + s.amount, 0);
    if (Math.abs(money2(sum) - money2(args.amount)) > 0.01) {
      throw new Error('Split shares must sum to the total');
    }

    await ctx.db.patch(args.expenseId, {
      title: args.title,
      category: args.category,
      amount: money2(args.amount),
      paidBy: args.paidBy,
      splitType: args.splitType,
      shares: args.shares.map((s) => ({ userId: s.userId, amount: money2(s.amount) })),
      splitNote: args.splitNote,
      note: args.note,
    });

    await ctx.db.insert('activity', {
      tripId: expense.tripId,
      actor: user._id,
      kind: 'expense',
      text: `edited ${args.title}`,
    });
  },
});
```

- [ ] **Step 2: Add the `remove` mutation**

Append after `update`:

```ts
export const remove = mutation({
  args: { expenseId: v.id('expenses') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const expense = await ctx.db.get(args.expenseId);
    if (!expense) throw new Error('Expense not found');
    const trip = await ctx.db.get(expense.tripId);
    if (!trip) throw new Error('Trip not found');
    if ((trip.status ?? (trip.settled ? 'closed' : 'open')) === 'closed') {
      throw new Error('Trip is closed');
    }

    const membership = await ctx.db
      .query('memberships')
      .withIndex('by_trip_user', (q) => q.eq('tripId', expense.tripId).eq('userId', user._id))
      .unique();
    if (user._id !== expense.paidBy && membership?.role !== 'treasurer') {
      throw new Error('Not allowed to delete this expense');
    }

    if (expense.receiptId) await ctx.storage.delete(expense.receiptId);
    await ctx.db.delete(args.expenseId);

    await ctx.db.insert('activity', {
      tripId: expense.tripId,
      actor: user._id,
      kind: 'expense',
      text: `removed ${expense.title}`,
    });
  },
});
```

- [ ] **Step 3: Regenerate types + typecheck**

Run: `npx convex codegen && npx tsc --noEmit`
Expected: PASS. `api.expenses.update` and `api.expenses.remove` now exist. If `codegen` fails on
auth/network, that's acceptable — still ensure `npx tsc --noEmit` passes. Do NOT start
`npx convex dev` (long-running).

- [ ] **Step 4: Commit**

```bash
git add convex/expenses.ts convex/_generated
git commit -m "feat(convex): expenses.update + expenses.remove mutations"
```

---

## Task 3: Edit mode in the add-expense form

**Files:**
- Modify: `src/app/add/expense.tsx`

Context: `AddExpense` reads `tripId` from params, holds form state (`title`, `amountStr`,
`category`, `paidBy`, `included`, `mode`, `custom`), computes `shares`, and `submit()` calls
`api.expenses.add`. `mode` is `'equal' | 'custom' | ...`; the schema `splitType` is
`'equal' | 'custom' | 'shares'` and `submit` maps `isEqual ? 'equal' : 'custom'`. A `TopBar`
sub-component (bottom of file) renders the "New expense" title and "Save" button.

- [ ] **Step 1: Read `expenseId` param + wire the update mutation + existing-expense query**

In `src/app/add/expense.tsx`, change the params line and add the edit query/mutation. Replace:

```tsx
  const { tripId: tripIdParam } = useLocalSearchParams<{ tripId: string }>();
  const tripId = tripIdParam as Id<'trips'>;
  const data = useQuery(api.trips.get, tripId ? { tripId } : 'skip');
  const addExpense = useMutation(api.expenses.add);
```

with:

```tsx
  const { tripId: tripIdParam, expenseId: expenseIdParam } = useLocalSearchParams<{
    tripId: string;
    expenseId?: string;
  }>();
  const tripId = tripIdParam as Id<'trips'>;
  const editing = !!expenseIdParam;
  const data = useQuery(api.trips.get, tripId ? { tripId } : 'skip');
  const existing = useQuery(
    api.expenses.get,
    expenseIdParam ? { expenseId: expenseIdParam as Id<'expenses'> } : 'skip',
  );
  const addExpense = useMutation(api.expenses.add);
  const updateExpense = useMutation(api.expenses.update);
```

- [ ] **Step 2: Skip the members-seed effect in edit mode, and seed from the expense instead**

The existing effect (seeds `paidBy`/`included` from trip members) must not clobber edit values.
Replace:

```tsx
  // Seed paidBy / included once trip data has loaded.
  useEffect(() => {
    if (!data) return;
    setPaidBy((prev) => prev ?? data.members[0]?.userId);
    setIncluded((prev) => (prev.length ? prev : data.members.map((m) => m.userId)));
  }, [data]);
```

with:

```tsx
  // Seed paidBy / included once trip data has loaded (add mode only).
  useEffect(() => {
    if (!data || editing) return;
    setPaidBy((prev) => prev ?? data.members[0]?.userId);
    setIncluded((prev) => (prev.length ? prev : data.members.map((m) => m.userId)));
  }, [data, editing]);

  // Edit mode: seed the whole form from the existing expense, once.
  const seeded = useRef(false);
  useEffect(() => {
    if (!existing || seeded.current) return;
    seeded.current = true;
    setTitle(existing.title);
    setAmountStr(String(existing.amount));
    setCategory(existing.category);
    setPaidBy(existing.paidBy);
    setIncluded(existing.shares.map((s) => s.userId));
    setMode(existing.splitType === 'equal' ? 'equal' : 'custom');
    if (existing.splitType !== 'equal') {
      const next: Record<string, string> = {};
      for (const s of existing.shares) next[s.userId] = String(s.amount);
      setCustom(next);
    }
  }, [existing]);
```

(`useRef` is already imported in this file.)

- [ ] **Step 3: Branch `submit` to update when editing**

In `submit`, replace the `await addExpense({ … }); router.back();` block. Find:

```tsx
      await addExpense({
        tripId,
        title: title.trim() || `${category} expense`,
        amount,
        category,
        paidBy,
        splitType: isEqual ? 'equal' : 'custom',
        shares,
        splitNote: isEqual ? `Split equally · ${included.length}` : 'Custom split',
        receiptId,
      });
      router.back();
```

Replace with:

```tsx
      const payload = {
        title: title.trim() || `${category} expense`,
        amount,
        category,
        paidBy,
        splitType: (isEqual ? 'equal' : 'custom') as 'equal' | 'custom',
        shares,
        splitNote: isEqual ? `Split equally · ${included.length}` : 'Custom split',
      };
      if (editing) {
        await updateExpense({ expenseId: expenseIdParam as Id<'expenses'>, ...payload });
      } else {
        await addExpense({ tripId, ...payload, receiptId });
      }
      router.back();
```

(Receipt attach/replace stays add-only — editing keeps the expense's existing receipt untouched,
per spec YAGNI.)

- [ ] **Step 4: Show "Edit expense" in the TopBar when editing**

Change the `TopBar` component signature and title. Replace:

```tsx
function TopBar({ onCancel, onSave, valid }: { onCancel: () => void; onSave: () => void; valid: boolean }) {
```

with:

```tsx
function TopBar({
  onCancel,
  onSave,
  valid,
  editing,
}: {
  onCancel: () => void;
  onSave: () => void;
  valid: boolean;
  editing?: boolean;
}) {
```

and replace the title line:

```tsx
      <AppText variant="body" weight={700}>
        New expense
      </AppText>
```

with:

```tsx
      <AppText variant="body" weight={700}>
        {editing ? 'Edit expense' : 'New expense'}
      </AppText>
```

Then pass `editing` at both `<TopBar … />` call sites (the loading branch and the main render):
add `editing={editing}` to each `<TopBar` usage.

- [ ] **Step 5: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: tsc PASS; no new lint errors from this file.

- [ ] **Step 6: Commit**

```bash
git add src/app/add/expense.tsx
git commit -m "feat: edit mode in add-expense form"
```

---

## Task 4: Wire + gate Edit/Delete on the detail screen

**Files:**
- Modify: `src/app/expense/[id].tsx`

Context: `ExpenseDetail` has `expense` (`expenses.get`) and `data` (`trips.get`, which returns
`members` — each with `role` and `userId` — plus `currentUserId` and `status`). It imports
`useMutation`, `Alert`, `useLocalSearchParams` but NOT `router`. The Delete `Pressable` and
"Edit expense" `Button` near the end have no `onPress`.

- [ ] **Step 1: Add imports + mutation + permission compute**

Add `router` to the expo-router import and import the predicate. Change:

```tsx
import { useLocalSearchParams } from 'expo-router';
```

to:

```tsx
import { router, useLocalSearchParams } from 'expo-router';
```

and add with the other `@/lib` imports:

```tsx
import { canEditExpense } from '@/lib/expensePerms';
```

Inside the component, add the remove mutation near the other `useMutation` calls:

```tsx
  const removeExpense = useMutation(api.expenses.remove);
```

Then, where `expense` and `data` are used in the loaded render (after the existing loading guard,
alongside other derived values), add:

```tsx
  const treasurerUserId = data?.members.find((m) => m.role === 'treasurer')?.userId;
  const canEdit =
    !!expense &&
    !!data &&
    data.status !== 'closed' &&
    canEditExpense(data.currentUserId, expense.paidBy, treasurerUserId);

  const confirmDelete = () => {
    if (!expense) return;
    Alert.alert('Delete expense?', 'This removes it from the trip and can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeExpense({ expenseId: id as Id<'expenses'> });
            router.back();
          } catch (e) {
            Alert.alert('Could not delete', e instanceof Error ? e.message : 'Try again.');
          }
        },
      },
    ]);
  };
```

- [ ] **Step 2: Gate + wire the button row**

Find the action row (the `<View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>` holding
the Delete `Pressable` and the "Edit expense" `Button`). Wrap it so it only renders when
`canEdit`, wire the Delete `Pressable`'s `onPress` to `confirmDelete`, and wire the Edit `Button`'s
`onPress` to navigate to the form in edit mode. Replace:

```tsx
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
          <Pressable
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 52,
              borderRadius: radius.pill,
              borderWidth: 1.5,
              borderColor: colors.terracotta,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <AppText
              style={{ fontFamily: fonts.uiSemibold, fontSize: typeScale.body, color: colors.terracotta }}
            >
              Delete
            </AppText>
          </Pressable>
          <Button title="Edit expense" fullWidth={false} style={{ flex: 2 }} />
        </View>
```

with:

```tsx
        {canEdit ? (
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
            <Pressable
              onPress={confirmDelete}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 52,
                borderRadius: radius.pill,
                borderWidth: 1.5,
                borderColor: colors.terracotta,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <AppText
                style={{ fontFamily: fonts.uiSemibold, fontSize: typeScale.body, color: colors.terracotta }}
              >
                Delete
              </AppText>
            </Pressable>
            <Button
              title="Edit expense"
              fullWidth={false}
              style={{ flex: 2 }}
              onPress={() => router.push(`/add/expense?expenseId=${id}&tripId=${expense.tripId}`)}
            />
          </View>
        ) : null}
```

- [ ] **Step 3: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: tsc PASS; no new lint errors. (`router.push` with an inline template literal satisfies
typedRoutes; `Button` accepts `onPress`.)

- [ ] **Step 4: Full test run**

Run: `npx jest`
Expected: PASS — existing suites plus `expensePerms.test.ts` all green.

- [ ] **Step 5: Commit**

```bash
git add src/app/expense/[id].tsx
git commit -m "feat: wire + gate edit/delete on expense detail"
```

---

## Task 5: Manual verification

- [ ] **Step 1: Run the app**

Run `npx convex dev` (one terminal — this also deploys the new mutations to your dev deployment)
and `npm run ios` (another).

- [ ] **Step 2: Walk the flows**

- As the **payer**: open one of your expenses → Edit expense → change the amount and/or split →
  Save → detail and the trip's balances reflect the change.
- As the **treasurer**: open another member's expense → Edit/Delete are visible and work.
- As a **non-payer, non-treasurer**: open someone else's expense → no Edit/Delete buttons.
- **Delete**: tap Delete → confirm → returns to the trip, expense gone; if it had a receipt, the
  stored file is removed.
- **Closed trip**: open an expense on a closed trip → no Edit/Delete buttons (and the mutations
  reject if called).

---

## Self-Review Notes

- **Spec coverage:** predicate + tests (T1); `update`/`remove` with open-trip + payer/treasurer
  guard, receipt cleanup, activity log (T2); form edit mode — seed + update (T3); detail gate +
  wire, delete confirm (T4); manual matrix (T5). Editing after close blocked via the open guard.
  No receipt-editing, audit trail, or undo — matches spec YAGNI.
- **Type consistency:** `canEditExpense(currentUserId?, expensePaidBy, treasurerUserId?)` from T1
  is called identically in T4; `update` args (T2) match the `payload` shape submitted in T3
  (`title, amount, category, paidBy, splitType, shares, splitNote` + `expenseId`); `remove({ expenseId })`
  from T2 matches the call in T4.
- **Server-authoritative:** the client gate (T4) hides buttons; the mutations (T2) enforce
  permission + open-trip independently.
