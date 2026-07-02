# Cash out, dues & unified history — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Splitwise-style "Settle up" with a kitty-first model: money leaves the pot only via a dedicated **Cash out** flow (mid-trip withdrawal + close-out sweep), residual debts are tracked as **dues**, and every money movement appears in one unified append-only **history** ledger.

**Architecture:** Kitty-first. `net = contributed − share − payouts`, `potCash = collected − spent − Σpayouts`. Close-out pays creditors pro-rata from real pot cash (pure `computeCloseout`), the shortfall becomes debtor→creditor `dues`. Post-close settlement routes through the kitty (debtor `payIn` → creditor `claim`). History is a derived read merging contributions, expenses, payouts, dues, and activity.

**Tech Stack:** Expo SDK 56 (React Native, expo-router), Convex, TypeScript, Jest (jest-expo preset).

**Spec:** `docs/superpowers/specs/2026-07-01-cashout-receipts-history-design.md`

---

## Naming note (differs from spec)

- The IOU table is named **`dues`** (not `receipts`) — the `receipts` route already exists (expense photo gallery). Payout kind is `due_settle`; ledger kinds `due_created` / `due_settle`.
- The unified history screen route is **`/trip/[id]/history`**.

## Scope note (descoped from spec)

- **Append-only reversal rows are NOT built.** No expense/contribution edit or delete mutation exists (`convex/expenses.ts`, `convex/contributions.ts` have only `add`), so history cannot leak yet. Revisit when edit/delete is added.

## Data-safety note

- `trips.status` / `trips.closedAt` are **optional**; `trips.settled` is **kept**. Existing docs (Wales, seed) have no `status` — reads use `trip.status ?? (trip.settled ? 'closed' : 'open')`.
- The `transfers` table definition **stays in `schema.ts`** (existing rows would fail validation if removed) but all code referencing it is deleted.
- `activity.kind` gains `'payout'` and `'due'` — additive union changes are safe for existing rows.

## File structure

| File | Responsibility |
|------|----------------|
| `convex/schema.ts` | + `payouts`, `dues` tables; `trips.status`/`closedAt`; `activity.kind` +2 literals |
| `convex/lib/money.ts` (new) | `round2` (convex source of truth after settle.ts deletion) |
| `src/lib/closeout.ts` (new) | pure `computeCloseout` + `pairDues` (tested) |
| `convex/lib/closeout.ts` (new) | identical mirror of `src/lib/closeout.ts` for the Convex runtime |
| `convex/lib/ledger.ts` (new) | pure `foldLedger` (running balance, tested) |
| `convex/payouts.ts` (new) | `withdraw`, `closeTrip`, `unclose`, `payIn`, `claim` mutations; `mine` query |
| `convex/history.ts` (new) | `list` query merging all money sources + activity |
| `convex/trips.ts` | `get` returns `potCash`, `status`, payout-aware `net` |
| `convex/settle.ts`, `convex/lib/settle.ts` | **deleted** |
| `src/app/trip/[id]/index.tsx` | Settle up → Cash out; Close in `…`; "See all" → history; closed banner |
| `src/app/trip/[id]/cash-out.tsx` (new) | mid-trip withdrawal UI |
| `src/app/trip/[id]/close.tsx` (new) | close confirm + preview |
| `src/app/trip/[id]/history.tsx` (new) | unified ledger UI |
| `src/app/trip/[id]/dues.tsx` (new) | post-close pay-in / claim UI |
| `src/components/ExpenseRow.tsx`, `src/app/expense/[id].tsx` | "Paid from kitty" / "Logged by" |
| `src/app/trip/[id]/settle.tsx`, `record-payment.tsx`, `settle-complete.tsx` | **deleted** |
| `src/app/trip/[id]/balances.tsx` | remove settle button |

Run all commands from `/Users/sudwipto/Desktop/tide/tide-app`. There is no git repo; the "Commit" steps are replaced by a verify gate (`npx tsc --noEmit && npm run lint && npm test`).

---

## Task 1: Pure close-out logic (TDD)

**Files:**
- Create: `src/lib/closeout.ts`
- Test: `src/lib/__tests__/closeout.test.ts`

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/__tests__/closeout.test.ts
import { computeCloseout } from '../closeout';

const M = (userId: string, net: number) => ({ userId, net });

describe('computeCloseout', () => {
  it('all even → no payouts, no dues', () => {
    const r = computeCloseout([M('a', 0), M('b', 0)], 0);
    expect(r.payouts).toEqual([]);
    expect(r.dues).toEqual([]);
  });

  it('surplus, no debtors → creditors paid full, no dues', () => {
    // a over-contributed +100, b +50, pot has the full 150
    const r = computeCloseout([M('a', 100), M('b', 50)], 150);
    expect(r.dues).toEqual([]);
    expect(r.payouts).toEqual(
      expect.arrayContaining([
        { userId: 'a', amount: 100 },
        { userId: 'b', amount: 50 },
      ]),
    );
    expect(r.payouts.reduce((s, p) => s + p.amount, 0)).toBe(150);
  });

  it('shortfall → pro-rata payouts; dues sum to shortfall', () => {
    // creditors a +910, c +300 (claim 1210); pot cash 800; debtor b -410
    const r = computeCloseout([M('a', 910), M('c', 300), M('b', -410)], 800);
    // pro-rata: a = round2(910*800/1210)=601.65, c = round2(300*800/1210)=198.35
    const paidTotal = r.payouts.reduce((s, p) => s + p.amount, 0);
    expect(paidTotal).toBe(800); // remainder allocated so total == cash exactly
    const dueTotal = r.dues.reduce((s, d) => s + d.amount, 0);
    expect(dueTotal).toBe(410); // == |debtor net| == shortfall
    // every due is debtor b → a creditor
    expect(r.dues.every((d) => d.debtor === 'b')).toBe(true);
  });

  it('empty pot, one debtor one creditor → full due, no payout', () => {
    const r = computeCloseout([M('a', 90), M('b', -90)], 0);
    expect(r.payouts).toEqual([]);
    expect(r.dues).toEqual([{ debtor: 'b', creditor: 'a', amount: 90 }]);
  });

  it('multi debtor + multi creditor greedy pairing is deterministic', () => {
    const r = computeCloseout(
      [M('a', 60), M('c', 40), M('b', -70), M('d', -30)],
      0,
    );
    expect(r.dues.reduce((s, d) => s + d.amount, 0)).toBe(100);
    // greedy largest-first: b(70) pairs a(60) then c(10); d(30) pairs c(30)
    expect(r.dues).toEqual([
      { debtor: 'b', creditor: 'a', amount: 60 },
      { debtor: 'b', creditor: 'c', amount: 10 },
      { debtor: 'd', creditor: 'c', amount: 30 },
    ]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- closeout`
Expected: FAIL — "Cannot find module '../closeout'".

- [ ] **Step 3: Write the implementation**

```typescript
// src/lib/closeout.ts
/**
 * Pure close-out math — kitty-first, UI/DB independent.
 *
 * Given each member's net (contributed − share − payouts) at the freeze moment
 * and the real cash in the pot, pay creditors (net > 0) pro-rata by claim from
 * the available cash, then record the unmet remainder as debtor→creditor dues.
 */
export type MemberNet = { userId: string; net: number };
export type CloseoutPayout = { userId: string; amount: number };
export type CloseoutDue = { debtor: string; creditor: string; amount: number };
export type CloseoutResult = { payouts: CloseoutPayout[]; dues: CloseoutDue[] };

const EPS = 0.005;
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeCloseout(members: MemberNet[], potCash: number): CloseoutResult {
  const creditors = members
    .filter((m) => m.net > EPS)
    .map((m) => ({ userId: m.userId, net: round2(m.net) }))
    .sort((a, b) => b.net - a.net);
  const debtors = members
    .filter((m) => m.net < -EPS)
    .map((m) => ({ userId: m.userId, owe: round2(-m.net) }))
    .sort((a, b) => b.owe - a.owe);

  const totalClaim = round2(creditors.reduce((s, c) => s + c.net, 0));
  const cash = Math.max(0, round2(Math.min(potCash, totalClaim)));

  // Pro-rata payout per creditor; allocate rounding remainder to largest claim.
  const payouts: CloseoutPayout[] = [];
  const paidByUser: Record<string, number> = {};
  if (totalClaim > EPS && cash > EPS) {
    let allocated = 0;
    creditors.forEach((c, i) => {
      let amount = i === 0 ? 0 : round2((c.net * cash) / totalClaim);
      if (i !== 0) allocated = round2(allocated + amount);
      // largest claim (index 0) absorbs the remainder so Σ payouts === cash
      if (i === 0) amount = round2(cash - creditorsRemainder(creditors, cash, totalClaim));
      if (amount > EPS) {
        payouts.push({ userId: c.userId, amount });
        paidByUser[c.userId] = amount;
      }
    });
  }

  // Remaining creditor claim after payout = shortfall to be covered by dues.
  const remaining = creditors
    .map((c) => ({ userId: c.userId, left: round2(c.net - (paidByUser[c.userId] ?? 0)) }))
    .filter((c) => c.left > EPS);

  // Greedy largest-first pairing of debtors → remaining creditors.
  const dues: CloseoutDue[] = [];
  let ci = 0;
  for (const d of debtors) {
    let owe = d.owe;
    while (owe > EPS && ci < remaining.length) {
      const c = remaining[ci];
      const amount = round2(Math.min(owe, c.left));
      dues.push({ debtor: d.userId, creditor: c.userId, amount });
      owe = round2(owe - amount);
      c.left = round2(c.left - amount);
      if (c.left <= EPS) ci++;
    }
  }
  return { payouts, dues };
}

/** Sum of pro-rata payouts for all creditors except the largest (index 0). */
function creditorsRemainder(
  creditors: { userId: string; net: number }[],
  cash: number,
  totalClaim: number,
): number {
  let sum = 0;
  for (let i = 1; i < creditors.length; i++) {
    sum = round2(sum + round2((creditors[i].net * cash) / totalClaim));
  }
  return sum;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- closeout`
Expected: PASS (all 5 tests).

- [ ] **Step 5: Verify gate**

Run: `npx tsc --noEmit`
Expected: no errors.

---

## Task 2: Mirror close-out logic into Convex

**Files:**
- Create: `convex/lib/closeout.ts`
- Create: `convex/lib/money.ts`

The Convex bundler only bundles `convex/`, so the pure logic is duplicated here (the codebase already dual-copies `settle.ts`).

- [ ] **Step 1: Create `convex/lib/money.ts`**

```typescript
// convex/lib/money.ts
/** Round to 2 decimal places (money). Convex source of truth. */
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
```

- [ ] **Step 2: Create `convex/lib/closeout.ts`**

Copy the full contents of `src/lib/closeout.ts` (from Task 1 Step 3) into `convex/lib/closeout.ts`, but change the top so it re-exports `round2` from the shared money util:

```typescript
// convex/lib/closeout.ts
import { round2 } from './money';

export type MemberNet = { userId: string; net: number };
export type CloseoutPayout = { userId: string; amount: number };
export type CloseoutDue = { debtor: string; creditor: string; amount: number };
export type CloseoutResult = { payouts: CloseoutPayout[]; dues: CloseoutDue[] };

const EPS = 0.005;

export function computeCloseout(members: MemberNet[], potCash: number): CloseoutResult {
  // ... identical body to src/lib/closeout.ts (Task 1 Step 3) ...
}

function creditorsRemainder(/* identical */): number { /* ... */ }
```

(Delete the local `round2` definition here since it's imported from `./money`. Everything else is identical.)

- [ ] **Step 3: Verify gate**

Run: `npx tsc --noEmit`
Expected: no errors.

---

## Task 3: Schema changes

**Files:**
- Modify: `convex/schema.ts`

- [ ] **Step 1: Add `status`/`closedAt` to `trips`**

In `convex/schema.ts`, the `trips` table (currently lines 32-40), add two optional fields after `settled: v.boolean(),`:

```typescript
  trips: defineTable({
    name: v.string(),
    currency,
    kittyTarget: v.number(),
    perPersonTarget: v.number(),
    createdBy: v.id('users'),
    inviteCode: v.string(),
    settled: v.boolean(),
    status: v.optional(v.union(v.literal('open'), v.literal('closed'))),
    closedAt: v.optional(v.number()),
  }).index('by_invite', ['inviteCode']),
```

- [ ] **Step 2: Add `payouts` and `dues` tables**

Add after the `contributions` table (currently ends line 74):

```typescript
  // Money leaving the pot to a member (mid-trip withdrawal, close-out share,
  // or a post-close creditor claim). amount > 0, real cash out of the pot.
  payouts: defineTable({
    tripId: v.id('trips'),
    userId: v.id('users'),
    amount: v.number(),
    kind: v.union(
      v.literal('withdrawal'),
      v.literal('closeout'),
      v.literal('due_settle'),
    ),
  }).index('by_trip', ['tripId']),

  // Frozen IOUs created at close when pot cash < total creditor claims.
  // Settlement routes through the kitty: debtorPaid (paid into pot) and
  // creditorClaimed (pulled from pot) flip independently; fully settled = both.
  dues: defineTable({
    tripId: v.id('trips'),
    debtor: v.id('users'),
    creditor: v.id('users'),
    amount: v.number(),
    debtorPaid: v.boolean(),
    creditorClaimed: v.boolean(),
  }).index('by_trip', ['tripId']),
```

- [ ] **Step 3: Extend `activity.kind`**

In the `activity` table, extend the `kind` union (currently lines 89-94) to add `'payout'` and `'due'`:

```typescript
    kind: v.union(
      v.literal('expense'),
      v.literal('contrib'),
      v.literal('settle'),
      v.literal('join'),
      v.literal('payout'),
      v.literal('due'),
    ),
```

Leave the `transfers` table definition unchanged (existing rows depend on it).

- [ ] **Step 4: Verify gate**

Run: `npx tsc --noEmit`
Expected: no errors. (The generated Convex types under `convex/_generated` regenerate on `npx convex dev`; `tsc` uses the committed generated types — if it errors on the new tables, run `npx convex codegen` first, then re-run `tsc`.)

---

## Task 4: Repoint `round2` imports, then delete settle libs

**Files:**
- Modify: `convex/trips.ts:5`, `convex/contributions.ts:4`, `convex/expenses.ts:4`
- Delete: `convex/lib/settle.ts`, `convex/settle.ts`

- [ ] **Step 1: Repoint imports**

In `convex/trips.ts` change line 5:
```typescript
import { round2 } from './lib/money';
```
In `convex/contributions.ts` change line 4:
```typescript
import { round2 } from './lib/money';
```
In `convex/expenses.ts` change line 4:
```typescript
import { round2 as money2 } from './lib/money';
```

- [ ] **Step 2: Delete settle server files**

Run:
```bash
rm convex/settle.ts convex/lib/settle.ts
```

- [ ] **Step 3: Verify gate**

Run: `npx convex codegen && npx tsc --noEmit`
Expected: no errors. (Deleting `convex/settle.ts` removes `api.settle` from generated types — any remaining reference will surface here. The app-side references in `settle.tsx`/`record-payment.tsx` are removed in Task 11.)

---

## Task 5: Payout-aware nets & potCash in `trips.get`

**Files:**
- Modify: `convex/trips.ts`

- [ ] **Step 1: Update `computeNets` to subtract payouts**

Replace `computeNets` (currently lines 269-285) with a version that accepts payouts:

```typescript
/** net = contributed − share − payouts. positive = still to receive. */
export function computeNets(
  members: { userId: Id<'users'> }[],
  expenses: Doc<'expenses'>[],
  contributions: Doc<'contributions'>[],
  payouts: Doc<'payouts'>[] = [],
): Record<string, number> {
  const nets: Record<string, number> = {};
  for (const m of members) {
    const contributed = contributions
      .filter((c) => c.userId === m.userId)
      .reduce((a, c) => a + c.amount, 0);
    let share = 0;
    for (const e of expenses) for (const s of e.shares) if (s.userId === m.userId) share += s.amount;
    const paidOut = payouts
      .filter((p) => p.userId === m.userId)
      .reduce((a, p) => a + p.amount, 0);
    nets[m.userId] = round2(contributed - share - paidOut);
  }
  return nets;
}
```

- [ ] **Step 2: Fetch payouts and return `potCash` + `status` in `get`**

In the `get` query handler (lines 192-232), after the `contributions` fetch (line 209) add:

```typescript
    const payouts = await ctx.db
      .query('payouts')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .collect();
```

Change the `computeNets` call (line 211) to pass payouts:
```typescript
    const nets = computeNets(members, expenses, contributions, payouts);
```

After `const spent = ...` (line 213) add:
```typescript
    const paidOut = round2(payouts.reduce((a, p) => a + p.amount, 0));
    const potCash = round2(collected - spent - paidOut);
    const status = trip.status ?? (trip.settled ? 'closed' : 'open');
```

In the returned object (lines 218-230) add these fields:
```typescript
      potCash,
      paidOut,
      status,
```

- [ ] **Step 3: Verify gate**

Run: `npx tsc --noEmit`
Expected: no errors. (`myTrips` still calls the old `totals`; leave it — `computeNets`'s new param is optional.)

---

## Task 6: Payout mutations (`convex/payouts.ts`)

**Files:**
- Create: `convex/payouts.ts`

- [ ] **Step 1: Create the file**

```typescript
// convex/payouts.ts
import { v } from 'convex/values';
import { mutation, query, type QueryCtx } from './_generated/server';
import type { Id } from './_generated/dataModel';
import { requireUser } from './users';
import { computeNets, membersOf } from './trips';
import { round2 } from './lib/money';
import { computeCloseout } from './lib/closeout';

const EPS = 0.005;

async function loadFinance(ctx: QueryCtx, tripId: Id<'trips'>) {
  const members = await membersOf(ctx, tripId);
  const expenses = await ctx.db.query('expenses').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect();
  const contributions = await ctx.db.query('contributions').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect();
  const payouts = await ctx.db.query('payouts').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect();
  const nets = computeNets(members, expenses, contributions, payouts);
  const collected = round2(contributions.reduce((a, c) => a + c.amount, 0));
  const spent = round2(expenses.reduce((a, e) => a + e.amount, 0));
  const paidOut = round2(payouts.reduce((a, p) => a + p.amount, 0));
  const potCash = round2(collected - spent - paidOut);
  return { members, nets, potCash };
}

/** Mid-trip withdrawal: a creditor pulls up to min(their net, potCash). */
export const withdraw = mutation({
  args: { tripId: v.id('trips'), amount: v.number() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const { nets, potCash } = await loadFinance(ctx, args.tripId);
    const myNet = nets[user._id] ?? 0;
    const max = round2(Math.min(myNet, potCash));
    const amount = round2(args.amount);
    if (amount <= 0) throw new Error('Amount must be positive');
    if (amount > max + EPS) throw new Error(`You can withdraw at most ${max}`);
    await ctx.db.insert('payouts', { tripId: args.tripId, userId: user._id, amount, kind: 'withdrawal' });
    const trip = await ctx.db.get(args.tripId);
    await ctx.db.insert('activity', {
      tripId: args.tripId, actor: user._id, kind: 'payout',
      text: `withdrew ${trip?.currency ?? ''}${amount.toFixed(2)}`,
    });
    return amount;
  },
});

/** Close the trip: pay creditors pro-rata from pot cash, record dues for the rest. */
export const closeTrip = mutation({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error('Trip not found');
    if ((trip.status ?? (trip.settled ? 'closed' : 'open')) === 'closed') {
      throw new Error('Trip already closed');
    }
    const { members, nets, potCash } = await loadFinance(ctx, args.tripId);
    const memberNets = members.map((m) => ({ userId: m.userId as string, net: nets[m.userId] ?? 0 }));
    const { payouts, dues } = computeCloseout(memberNets, potCash);

    for (const p of payouts) {
      await ctx.db.insert('payouts', {
        tripId: args.tripId, userId: p.userId as Id<'users'>, amount: p.amount, kind: 'closeout',
      });
    }
    for (const d of dues) {
      await ctx.db.insert('dues', {
        tripId: args.tripId,
        debtor: d.debtor as Id<'users'>,
        creditor: d.creditor as Id<'users'>,
        amount: d.amount,
        debtorPaid: false,
        creditorClaimed: false,
      });
    }
    await ctx.db.patch(args.tripId, { status: 'closed', settled: dues.length === 0, closedAt: Date.now() });
    await ctx.db.insert('activity', {
      tripId: args.tripId, actor: user._id, kind: 'settle',
      text: `closed the trip · ${payouts.length} paid out, ${dues.length} dues`,
    });
    return { payouts: payouts.length, dues: dues.length };
  },
});

/** Reopen a trip — only allowed if no close-out cash has moved and no dues settled. */
export const unclose = mutation({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const dues = await ctx.db.query('dues').withIndex('by_trip', (q) => q.eq('tripId', args.tripId)).collect();
    const anySettled = dues.some((d) => d.debtorPaid || d.creditorClaimed);
    const payouts = await ctx.db.query('payouts').withIndex('by_trip', (q) => q.eq('tripId', args.tripId)).collect();
    const anyCloseout = payouts.some((p) => p.kind === 'closeout' || p.kind === 'due_settle');
    if (anySettled || anyCloseout) throw new Error('Cannot reopen: settlement already in progress');
    for (const d of dues) await ctx.db.delete(d._id);
    await ctx.db.patch(args.tripId, { status: 'open', settled: false, closedAt: undefined });
    await ctx.db.insert('activity', { tripId: args.tripId, actor: user._id, kind: 'settle', text: 'reopened the trip' });
  },
});

/** Post-close: a debtor pays their full outstanding amount back into the pot. */
export const payIn = mutation({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const dues = (await ctx.db.query('dues').withIndex('by_trip', (q) => q.eq('tripId', args.tripId)).collect())
      .filter((d) => d.debtor === user._id && !d.debtorPaid);
    const owed = round2(dues.reduce((a, d) => a + d.amount, 0));
    if (owed <= 0) throw new Error('Nothing to pay in');
    await ctx.db.insert('contributions', { tripId: args.tripId, userId: user._id, amount: owed });
    for (const d of dues) await ctx.db.patch(d._id, { debtorPaid: true });
    await maybeSettle(ctx, args.tripId);
    const trip = await ctx.db.get(args.tripId);
    await ctx.db.insert('activity', {
      tripId: args.tripId, actor: user._id, kind: 'due',
      text: `paid in ${trip?.currency ?? ''}${owed.toFixed(2)}`,
    });
    return owed;
  },
});

/** Post-close: a creditor pulls up to min(their outstanding claim, potCash). */
export const claim = mutation({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const { nets, potCash } = await loadFinance(ctx, args.tripId);
    const myNet = nets[user._id] ?? 0;
    const amount = round2(Math.min(myNet, potCash));
    if (amount <= 0) throw new Error('Nothing to claim yet');
    await ctx.db.insert('payouts', { tripId: args.tripId, userId: user._id, amount, kind: 'due_settle' });
    // Mark this creditor's dues claimed, oldest first, up to `amount`.
    let left = amount;
    const dues = (await ctx.db.query('dues').withIndex('by_trip', (q) => q.eq('tripId', args.tripId)).collect())
      .filter((d) => d.creditor === user._id && !d.creditorClaimed)
      .sort((a, b) => a._creationTime - b._creationTime);
    for (const d of dues) {
      if (left + EPS < d.amount) break;
      await ctx.db.patch(d._id, { creditorClaimed: true });
      left = round2(left - d.amount);
    }
    await maybeSettle(ctx, args.tripId);
    const trip = await ctx.db.get(args.tripId);
    await ctx.db.insert('activity', {
      tripId: args.tripId, actor: user._id, kind: 'due',
      text: `claimed ${trip?.currency ?? ''}${amount.toFixed(2)}`,
    });
    return amount;
  },
});

async function maybeSettle(ctx: QueryCtx & { db: any }, tripId: Id<'trips'>) {
  const dues = await ctx.db.query('dues').withIndex('by_trip', (q: any) => q.eq('tripId', tripId)).collect();
  const allDone = dues.every((d: any) => d.debtorPaid && d.creditorClaimed);
  if (allDone) await ctx.db.patch(tripId, { settled: true });
}

/** Dues involving the current user, split into what they owe / are owed. */
export const mine = query({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const dues = await ctx.db.query('dues').withIndex('by_trip', (q) => q.eq('tripId', args.tripId)).collect();
    const owe = round2(dues.filter((d) => d.debtor === user._id && !d.debtorPaid).reduce((a, d) => a + d.amount, 0));
    const owed = round2(dues.filter((d) => d.creditor === user._id && !d.creditorClaimed).reduce((a, d) => a + d.amount, 0));
    return { owe, owed };
  },
});
```

- [ ] **Step 2: Verify gate**

Run: `npx convex codegen && npx tsc --noEmit`
Expected: no errors.

Note: `Date.now()` is used inside the mutation (server runtime) — that is allowed in Convex mutations. (It is only workflow *scripts* that forbid it.)

---

## Task 7: Pure ledger fold (TDD)

**Files:**
- Create: `convex/lib/ledger.ts`
- Test: `src/lib/__tests__/ledger.test.ts`

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/__tests__/ledger.test.ts
import { foldLedger, type RawLedgerRow } from '../../../convex/lib/ledger';

const row = (ts: number, kind: RawLedgerRow['kind'], amount: number): RawLedgerRow =>
  ({ id: `${ts}`, ts, kind, actor: 'u', amount, label: '' });

describe('foldLedger', () => {
  it('computes a running pot balance in chronological order', () => {
    const rows = [
      row(3, 'expense', -50),
      row(1, 'contribution', 100),
      row(2, 'contribution', 100),
    ];
    const out = foldLedger(rows);
    // returned newest-first, but potBalanceAfter reflects chronological fold
    expect(out.map((r) => r.potBalanceAfter)).toEqual([150, 200, 100]);
    expect(out[0].ts).toBe(3); // newest first
  });

  it('informational rows (0) do not move the balance', () => {
    const out = foldLedger([row(1, 'contribution', 100), row(2, 'due_created', 0)]);
    expect(out[0].potBalanceAfter).toBe(100); // due_created row
    expect(out[1].potBalanceAfter).toBe(100);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- ledger`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

```typescript
// convex/lib/ledger.ts
import { round2 } from './money';

export type LedgerKind =
  | 'contribution' | 'expense' | 'withdrawal' | 'closeout'
  | 'due_settle' | 'due_created' | 'event';

export type RawLedgerRow = {
  id: string;
  ts: number;
  kind: LedgerKind;
  actor: string;
  amount: number; // signed: + into pot, − out; 0 informational
  label: string;
};

export type LedgerRow = RawLedgerRow & { potBalanceAfter: number };

/** Fold chronologically for a running pot balance, return newest-first. */
export function foldLedger(rows: RawLedgerRow[]): LedgerRow[] {
  const asc = [...rows].sort((a, b) => a.ts - b.ts);
  let bal = 0;
  const out: LedgerRow[] = asc.map((r) => {
    bal = round2(bal + r.amount);
    return { ...r, potBalanceAfter: bal };
  });
  return out.reverse();
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- ledger`
Expected: PASS.

- [ ] **Step 5: Verify gate**

Run: `npx tsc --noEmit`
Expected: no errors.

---

## Task 8: Unified history query (`convex/history.ts`)

**Files:**
- Create: `convex/history.ts`

- [ ] **Step 1: Create the file**

```typescript
// convex/history.ts
import { v } from 'convex/values';
import { query, type QueryCtx } from './_generated/server';
import type { Doc, Id } from './_generated/dataModel';
import { requireUser } from './users';
import { foldLedger, type RawLedgerRow } from './lib/ledger';

export const list = query({
  args: { tripId: v.id('trips') },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    const tripId = args.tripId;
    const [expenses, contributions, payouts, dues, activity] = await Promise.all([
      ctx.db.query('expenses').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect(),
      ctx.db.query('contributions').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect(),
      ctx.db.query('payouts').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect(),
      ctx.db.query('dues').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect(),
      ctx.db.query('activity').withIndex('by_trip', (q) => q.eq('tripId', tripId)).collect(),
    ]);

    const nameOf = await namer(ctx, [
      ...contributions.map((c) => c.userId),
      ...payouts.map((p) => p.userId),
      ...dues.flatMap((d) => [d.debtor, d.creditor]),
      ...expenses.map((e) => e.paidBy),
    ]);

    const rows: RawLedgerRow[] = [];
    for (const e of expenses)
      rows.push({ id: e._id, ts: e._creationTime, kind: 'expense', actor: e.paidBy, amount: -e.amount, label: e.title });
    for (const c of contributions)
      rows.push({ id: c._id, ts: c._creationTime, kind: 'contribution', actor: c.userId, amount: c.amount, label: `${nameOf(c.userId)} chipped in` });
    for (const p of payouts) {
      const kind = p.kind === 'withdrawal' ? 'withdrawal' : p.kind === 'closeout' ? 'closeout' : 'due_settle';
      rows.push({ id: p._id, ts: p._creationTime, kind, actor: p.userId, amount: -p.amount, label: labelForPayout(p, nameOf) });
    }
    for (const d of dues)
      rows.push({ id: d._id, ts: d._creationTime, kind: 'due_created', actor: d.debtor, amount: 0, label: `${nameOf(d.debtor)} owes ${nameOf(d.creditor)}` });
    // non-money activity only (money events already represented above)
    for (const a of activity)
      if (a.kind === 'join')
        rows.push({ id: a._id, ts: a._creationTime, kind: 'event', actor: a.actor, amount: 0, label: `${nameOf(a.actor)} ${a.text}` });

    return foldLedger(rows);
  },
});

function labelForPayout(p: Doc<'payouts'>, nameOf: (id: Id<'users'>) => string): string {
  const who = nameOf(p.userId);
  if (p.kind === 'withdrawal') return `${who} withdrew`;
  if (p.kind === 'closeout') return `${who} paid out at close`;
  return `${who} claimed`;
}

async function namer(ctx: QueryCtx, ids: Id<'users'>[]) {
  const uniq = [...new Set(ids)];
  const names: Record<string, string> = {};
  for (const id of uniq) names[id] = (await ctx.db.get(id))?.displayName ?? 'Someone';
  return (id: Id<'users'>) => names[id] ?? 'Someone';
}
```

- [ ] **Step 2: Verify gate**

Run: `npx convex codegen && npx tsc --noEmit`
Expected: no errors.

---

## Task 9: Dashboard — Cash out, Close, closed state

**Files:**
- Modify: `src/app/trip/[id]/index.tsx`

- [ ] **Step 1: Swap the Settle up quick-action for Cash out**

In `src/app/trip/[id]/index.tsx`, replace the "Settle up" `QuickAction` (line 193) with:

```tsx
        <QuickAction label="Cash out" icon={<ArrowUp size={20} color={colors.gold} />} bg={colors.well} onPress={() => router.push(`/trip/${id}/cash-out`)} />
```

- [ ] **Step 2: Repoint "See all" to history**

Change the "See all" press handler (line 200) from `/trip/${id}/balances` to:

```tsx
        <Pressable onPress={() => router.push(`/trip/${id}/history`)}>
```

- [ ] **Step 3: Add a "Close trip" affordance in the header menu**

The header `MoreHorizontal` button currently routes to `/receipts` (line 58). Change it to push a new lightweight action route `/trip/${id}/close` when the trip is open, or `/trip/${id}/dues` when closed:

```tsx
          <Pressable
            onPress={() => router.push(data.status === 'closed' ? `/trip/${id}/dues` : `/trip/${id}/close`)}
            hitSlop={12}
            style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
          >
            <MoreHorizontal size={22} color={colors.muted} />
          </Pressable>
```

(`data.status` now exists from Task 5. The photo-receipts gallery remains reachable from the History screen — see Task 12 note.)

- [ ] **Step 4: Show a closed banner**

Immediately after `const { trip, members, collected, spent, remaining, myNet, currentUserId } = data;` (line 40), destructure `status` and `potCash`:

```tsx
  const { trip, members, collected, spent, remaining, myNet, currentUserId, status, potCash } = data;
```

After the members-count subtitle block (after line 72), add:

```tsx
      {status === 'closed' ? (
        <Pressable onPress={() => router.push(`/trip/${id}/dues`)}>
          <Card style={{ marginBottom: 14, backgroundColor: colors.sageBg, borderColor: 'transparent', paddingVertical: 14 }}>
            <AppText variant="bodySm" weight={700} style={{ color: colors.sage }}>
              Trip closed{trip.settled ? ' · settled ✓' : ' · tap to settle dues'}
            </AppText>
          </Card>
        </Pressable>
      ) : null}
```

- [ ] **Step 5: Verify gate**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors (unused `Scale` import may warn — remove `Scale` from the lucide import on line 4 if lint flags it; it's still used in the low-kitty card, so keep it).

---

## Task 10: Cash out screen (mid-trip withdrawal)

**Files:**
- Create: `src/app/trip/[id]/cash-out.tsx`

- [ ] **Step 1: Create the screen**

Follow the form pattern in `src/app/add/contribution.tsx` (same `Screen`/`BackButton`/`Input`/`Button` components, `useMutation`). The screen reads `api.trips.get` for `myNet` and `potCash`, caps the amount, and calls `api.payouts.withdraw`.

```tsx
// src/app/trip/[id]/cash-out.tsx
import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { api, type Id } from '@/lib/api';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { money } from '@/lib/format';

export default function CashOut() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, { tripId });
  const withdraw = useMutation(api.payouts.withdraw);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  if (!data) return <Screen gradient><BackButton /></Screen>;
  const currency = data.trip.currency;
  const max = Math.max(0, Math.min(data.myNet, data.potCash));

  const submit = async () => {
    const n = Number(amount);
    if (!n || n <= 0 || n > max + 0.005) return;
    setBusy(true);
    try {
      await withdraw({ tripId, amount: n });
      router.back();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen gradient header={<BackButton />}>
      <AppText variant="titleLg" center style={{ marginBottom: 6 }}>Cash out</AppText>
      <AppText variant="bodySm" tone="muted" center style={{ marginBottom: 20 }}>
        You can withdraw up to {money(max, currency)} ({money(data.potCash, currency)} in the pot)
      </AppText>
      {max <= 0 ? (
        <AppText variant="body" center tone="muted">
          {data.potCash <= 0 ? 'Pot empty, nothing to withdraw.' : 'You have no surplus to withdraw.'}
        </AppText>
      ) : (
        <View style={{ gap: 16 }}>
          <Input value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder={`${currency}0.00`} />
          <Button title={busy ? 'Cashing out…' : `Withdraw ${amount ? money(Number(amount), currency) : ''}`} onPress={submit} />
        </View>
      )}
    </Screen>
  );
}
```

(If `Input`'s prop names differ, match `src/app/add/contribution.tsx`'s usage exactly.)

- [ ] **Step 2: Verify gate**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

---

## Task 11: Close screen + delete settle screens

**Files:**
- Create: `src/app/trip/[id]/close.tsx`
- Delete: `src/app/trip/[id]/settle.tsx`, `record-payment.tsx`, `settle-complete.tsx`
- Modify: `src/app/trip/[id]/balances.tsx`

- [ ] **Step 1: Delete the settle screens**

Run:
```bash
rm "src/app/trip/[id]/settle.tsx" "src/app/trip/[id]/record-payment.tsx" "src/app/trip/[id]/settle-complete.tsx"
```

- [ ] **Step 2: Remove the settle button from balances.tsx**

Open `src/app/trip/[id]/balances.tsx`. Remove the settle-up button/Pressable and any `router.push('.../settle')`. Keep the per-member balance bars (driven by `api.trips.get`). If a "Settle up" CTA was the only footer action, replace its label/handler with `Cash out` → `router.push(\`/trip/${id}/cash-out\`)`, or delete the footer. Verify no import of `@/lib/settle`'s `settleViaKitty` remains (balances used `api.trips.get`, so likely none).

- [ ] **Step 3: Create the close screen**

```tsx
// src/app/trip/[id]/close.tsx
import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { api, type Id } from '@/lib/api';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { money } from '@/lib/format';

export default function CloseTrip() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, { tripId });
  const closeTrip = useMutation(api.payouts.closeTrip);
  const [busy, setBusy] = useState(false);
  if (!data) return <Screen gradient><BackButton /></Screen>;
  const currency = data.trip.currency;

  const submit = async () => {
    setBusy(true);
    try {
      await closeTrip({ tripId });
      router.replace(`/trip/${id}/dues`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen gradient header={<BackButton />}>
      <AppText variant="titleLg" center style={{ marginBottom: 6 }}>Close trip</AppText>
      <AppText variant="bodySm" tone="muted" center style={{ marginBottom: 20 }}>
        Pays out {money(data.potCash, currency)} to whoever over-contributed, pro-rata.
        Anyone still owing gets a due to pay in later. You can reopen only until the first payment moves.
      </AppText>
      <View style={{ gap: 12 }}>
        <Button title={busy ? 'Closing…' : 'Close & pay out'} onPress={submit} />
      </View>
    </Screen>
  );
}
```

- [ ] **Step 4: Verify gate**

Run: `npx convex codegen && npx tsc --noEmit && npm run lint`
Expected: no errors. Any lingering `api.settle` reference will fail here — grep and fix: `grep -rn "api.settle\|@/lib/settle" src` should show only `@/lib/settle` `round2` imports in `edit-kitty.tsx`, `add/contribution.tsx`, `add/expense.tsx`, `trip/create.tsx` (all fine — that file still exists).

---

## Task 12: History screen

**Files:**
- Create: `src/app/trip/[id]/history.tsx`

- [ ] **Step 1: Create the screen**

Renders `api.history.list` newest-first with a signed amount, running-balance chip, and filter chips (All / In / Out / Dues). Follow the `Screen`/`Card`/`AppText` patterns from `index.tsx`.

```tsx
// src/app/trip/[id]/history.tsx
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from 'convex/react';
import { api, type Id } from '@/lib/api';
import { BackButton } from '@/components/ui/BackButton';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';

type Filter = 'all' | 'in' | 'out' | 'dues';
const IN = new Set(['contribution']);
const OUT = new Set(['withdrawal', 'closeout', 'due_settle', 'expense']);
const DUES = new Set(['due_created', 'due_settle']);

export default function History() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const rows = useQuery(api.history.list, { tripId });
  const data = useQuery(api.trips.get, { tripId });
  const [filter, setFilter] = useState<Filter>('all');
  const currency = data?.trip.currency ?? '$';

  const shown = (rows ?? []).filter((r) =>
    filter === 'all' ? true : filter === 'in' ? IN.has(r.kind) : filter === 'out' ? OUT.has(r.kind) : DUES.has(r.kind),
  );

  return (
    <Screen gradient header={<BackButton />}>
      <AppText variant="titleLg" center style={{ marginBottom: 14 }}>History</AppText>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        {(['all', 'in', 'out', 'dues'] as Filter[]).map((f) => (
          <AppText
            key={f}
            onPress={() => setFilter(f)}
            variant="meta"
            weight={700}
            style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: filter === f ? colors.sage : colors.card, color: filter === f ? colors.onInk : colors.muted }}
          >
            {f.toUpperCase()}
          </AppText>
        ))}
      </View>
      <Card padded={false}>
        {shown.map((r, i) => (
          <View key={r.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderTopWidth: i === 0 ? 0 : 1, borderColor: colors.cardBorder }}>
            <View style={{ flex: 1 }}>
              <AppText variant="body" weight={600}>{r.label}</AppText>
              <AppText variant="meta" tone="muted">Pot: {money(r.potBalanceAfter, currency)}</AppText>
            </View>
            {r.amount !== 0 ? (
              <AppText variant="money" style={{ color: r.amount > 0 ? colors.sage : colors.terracotta }}>
                {r.amount > 0 ? '+' : '−'}{money(Math.abs(r.amount), currency)}
              </AppText>
            ) : null}
          </View>
        ))}
        {rows && shown.length === 0 ? (
          <View style={{ padding: 18 }}><AppText variant="bodySm" tone="muted" center>Nothing here yet.</AppText></View>
        ) : null}
      </Card>
    </Screen>
  );
}
```

(If `AppText` has no `onPress`, wrap each chip in a `Pressable`.)

- [ ] **Step 2: Verify gate**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

---

## Task 13: Dues screen (post-close pay-in / claim)

**Files:**
- Create: `src/app/trip/[id]/dues.tsx`

- [ ] **Step 1: Create the screen**

Reads `api.payouts.mine` (`owe`/`owed`) and `api.trips.get` (`potCash`, `trip.settled`); calls `api.payouts.payIn` and `api.payouts.claim`.

```tsx
// src/app/trip/[id]/dues.tsx
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { api, type Id } from '@/lib/api';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { money } from '@/lib/format';

export default function Dues() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const mine = useQuery(api.payouts.mine, { tripId });
  const data = useQuery(api.trips.get, { tripId });
  const payIn = useMutation(api.payouts.payIn);
  const claim = useMutation(api.payouts.claim);
  const [busy, setBusy] = useState(false);
  if (!mine || !data) return <Screen gradient><BackButton /></Screen>;

  const currency = data.trip.currency;
  const claimable = Math.max(0, Math.min(mine.owed, data.potCash));
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); } finally { setBusy(false); } };

  return (
    <Screen gradient header={<BackButton />}>
      <AppText variant="titleLg" center style={{ marginBottom: 6 }}>Settle up dues</AppText>
      {data.trip.settled ? (
        <AppText variant="body" center tone="muted" style={{ marginTop: 20 }}>All settled ✓</AppText>
      ) : (
        <View style={{ gap: 14, marginTop: 12 }}>
          {mine.owe > 0 ? (
            <Card style={{ gap: 10 }}>
              <AppText variant="body" weight={700}>You owe {money(mine.owe, currency)}</AppText>
              <Button title={busy ? 'Paying…' : `Pay in ${money(mine.owe, currency)}`} onPress={() => run(() => payIn({ tripId }))} />
            </Card>
          ) : null}
          {mine.owed > 0 ? (
            <Card style={{ gap: 10 }}>
              <AppText variant="body" weight={700}>You're owed {money(mine.owed, currency)}</AppText>
              <AppText variant="meta" tone="muted">{money(claimable, currency)} ready to claim</AppText>
              <Button title={busy ? 'Claiming…' : `Claim ${money(claimable, currency)}`} onPress={() => run(() => claim({ tripId }))} />
            </Card>
          ) : null}
          {mine.owe <= 0 && mine.owed <= 0 ? (
            <AppText variant="body" center tone="muted">You're square. Waiting on others.</AppText>
          ) : null}
        </View>
      )}
    </Screen>
  );
}
```

- [ ] **Step 2: Verify gate**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

---

## Task 14: Relabel expense payer → "Paid from kitty" / "Logged by"

**Files:**
- Modify: `src/components/ExpenseRow.tsx:65`
- Modify: `src/app/expense/[id].tsx` (lines ~81-86)

- [ ] **Step 1: ExpenseRow.tsx**

Change line 65 from the `"{payerName} paid · "` form to attribute logging, not payment:

```tsx
{payerName ? `Logged by ${payerName} · ` : ''}
```

- [ ] **Step 2: expense/[id].tsx**

Change the `paidFrom` line (~line 82):

```tsx
  const paidFrom = 'Paid from kitty';
  const loggedBy = payer ? `Logged by ${payer.displayName}` : null;
  const subtitle = [expense.category, day ? dayLabel(day) : null, paidFrom, loggedBy]
    .filter(Boolean)
    .join(' · ');
```

- [ ] **Step 3: Verify gate**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

---

## Task 15: Full verification pass

**Files:** none (verification only)

- [ ] **Step 1: Static gate**

Run: `npx convex codegen && npx tsc --noEmit && npm run lint && npm test`
Expected: all green. `npm test` runs the new `closeout` and `ledger` suites plus existing `settle`/`kitty`/`deeplink` suites.

- [ ] **Step 2: Grep for dangling settle references**

Run: `grep -rn "api.settle\|settleViaKitty\|/settle\b\|record-payment\|settle-complete" src convex | grep -v node_modules`
Expected: no matches in `src/app` routing or `convex/` (only possibly `src/lib/settle.ts` internal + its test, which are intentionally kept).

- [ ] **Step 3: Manual smoke (dev)**

Start: `npx convex dev` (one terminal) and `npm run ios` (another). On the Wales trip:
1. Contribute enough that your net goes positive → **Cash out** appears usable, withdraw part, confirm pot + balance drop and a History row appears.
2. **Close trip** with a debtor still negative → creditors paid pro-rata, dues created, dashboard shows "Trip closed".
3. As the debtor, **Pay in**; as the creditor, **Claim** → after both, trip shows "settled ✓".
4. Open **History** → every event present with a sensible running pot balance, filters work.
5. Open an expense → shows "Paid from kitty · Logged by X".

---

## Self-review notes

- **Spec coverage:** kitty-first ✓ (Tasks 4/9), cash out both mid-trip+close ✓ (10/11), pro-rata from real cash ✓ (1/6), dues on shortfall ✓ (1/6), post-close kitty-routed pull ✓ (6/13), unified history ✓ (7/8/12), paidBy relabel ✓ (14), remove settle ✓ (4/11). Append-only reversal intentionally descoped (no delete/edit exists).
- **Type consistency:** `computeCloseout` returns `{payouts:{userId,amount}[], dues:{debtor,creditor,amount}[]}` — consumed unchanged in Task 6. `RawLedgerRow`/`foldLedger` shared between Task 7 and Task 8. `api.trips.get` gains `potCash`/`paidOut`/`status` in Task 5, consumed in Tasks 9/10/11/13.
- **No placeholders:** all code steps show full code; `src/lib/closeout.ts` body is written once and referenced (not re-pasted) only in the mirror step, which is an explicit copy instruction.
