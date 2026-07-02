# Cash out, receipts & unified history — design

**Date:** 2026-07-01
**Status:** Approved

## Problem

Tide currently mixes two irreconcilable money models on one screen:

- **Kitty (prepaid pot):** everyone `Contribute`s upfront, expenses are drawn
  from the pot. The ring / target / collected all speak this model.
- **Splitwise (post-hoc debt):** `Settle up` computes who-owes-whom and records
  `transfers`.

They overlap and confuse. For a **debtor**, `Contribute` and `Settle up` do the
same job (zero a negative balance) — but `Settle up` moves **no** dashboard
number (collected/spent/remaining/net all unchanged), so it reads as a ghost
no-op. Confirmed in code:

- `net = contributed − share` (`convex/trips.ts:269-285`). `paidBy` is stored but
  **never credited** — every expense is implicitly kitty-funded, yet the UI shows
  "Sudwipto Mondal paid", implying out-of-pocket tracking that does not exist.
- `Settle up` writes `transfers` (`convex/settle.ts`, `convex/lib/settle.ts`) with
  zero effect on aggregates.

**Decision:** commit to **kitty-first**. Remove `Settle up`. The only thing it did
that nothing else can — move money **out** of the pot to over-contributors — becomes
a dedicated **Cash out** flow. Add a **full append-only history** of every money
movement (contributed, spent, withdrawn, paid out, receipts).

Because payers are never credited, the **only** way to hold a positive net is to
**over-contribute**. Nobody becomes a creditor by paying an expense.

## Decisions (locked)

1. **Kitty-first.** Kill `Settle up` entirely.
2. **Cash out timing = both:** mid-trip per-person withdrawal **and** a final
   close-out sweep.
3. **Close-out pays creditors from real pot cash only**, never from money debtors
   have not paid in.
4. **Shortfall at close → receipts.** Debtor holds a "due" claim, creditor holds a
   "pending" claim. Debts persist; they do not vanish.
5. **Short-pot split = pro-rata by claim** (creditor's positive net).
6. **Post-close settlement routes through the kitty** (Q4=A): debtor pays into pot,
   creditor **pulls** (pull, not auto-push). Same two-step kitty model as the rest
   of the app — never direct peer-to-peer.
7. **History = one unified append-only chronological ledger**, running pot balance
   per row, built as a **derived read** (no stored ledger table).
8. **Data model = Approach 2:** keep `contributions`/`expenses`, add dedicated
   `payouts` + `receipts` tables.
9. **Mid-trip withdrawal never creates receipts** (capped at available cash);
   receipts only crystallize at **close**.
10. **`paidBy` relabel:** expenses show "Paid from kitty" + "Logged by X"; drop the
    "X paid" implication.
11. **Append-only history:** deletes/edits of expenses/contributions become
    **reversal** rows, not hard deletes.

## Data model — `convex/schema.ts`

Keep `contributions`, `expenses` unchanged. Add:

```typescript
// Money leaving the pot to a member (mid-trip withdrawal, close-out share,
// or a post-close creditor claim). Always > 0, always real cash out of the pot.
payouts: defineTable({
  tripId: v.id('trips'),
  userId: v.id('users'),          // who received the cash
  amount: v.number(),             // > 0
  kind: v.union(
    v.literal('withdrawal'),      // mid-trip: member pulls own surplus
    v.literal('closeout'),        // pro-rata share paid at close
    v.literal('receipt_settle'),  // post-close: creditor pulls newly-arrived cash
  ),
}).index('by_trip', ['tripId']),

// Frozen IOUs created at close when pot cash < total creditor claims.
receipts: defineTable({
  tripId: v.id('trips'),
  debtor: v.id('users'),          // owed money in (was negative net at close)
  creditor: v.id('users'),        // awaiting money (positive net unmet by cash)
  amount: v.number(),             // > 0, remaining owed on this pairing
  status: v.union(v.literal('pending'), v.literal('paid')),
}).index('by_trip', ['tripId']),
```

Extend `trips`:

```typescript
status: v.union(v.literal('open'), v.literal('closed')),  // replaces `settled`
closedAt: v.optional(v.number()),
```

**Remove:** `transfers` table, `convex/settle.ts`, `convex/lib/settle.ts`.

### Derived quantities

- **Pot cash** = `collected − spent − Σ payouts.amount`
- **Member net** = `contributed − share − Σ (their payouts.amount)`
  (a withdrawal reduces your positive net back toward 0)

`net = contributed − share` still holds pre-payout; payouts then draw a positive
net down. Sum of all member nets (pre-payout) = `collected − spent` = pot cash,
which is what makes close-out math close to zero.

## Flow 1 — Mid-trip withdrawal

Entry: a creditor (net > 0) taps **Cash out** on the dashboard.

- Max pullable = `min(myNet, potCash)`.
- `potCash == 0` → action disabled, "Pot empty, nothing to withdraw."
- Enter amount ≤ max → `payouts{kind:'withdrawal', userId:me, amount}` + activity row.
- Effect: potCash ↓, myNet ↓ toward 0. **No receipts** (capped at cash, pot always
  covers).

## Flow 2 — Close-out sweep

Entry: anyone taps **Close trip** (confirm dialog). One Convex transaction.
Core math lives in a **pure function** `computeCloseout(members, potCash)` →
`{ payouts[], receipts[] }`.

1. Snapshot each member `net = contributed − share − payouts`.
2. Partition: `creditors` (net > 0), `debtors` (net < 0).
3. `cash = potCash`, `totalClaim = Σ creditor nets`.
4. Pay each creditor pro-rata: `pay = round2(net × cash / totalClaim)` →
   `payouts{kind:'closeout'}`. Allocate any rounding remainder to the largest
   claim so `Σ payouts == cash` exactly.
5. Shortfall per creditor = `net − pay`; total shortfall = `totalClaim − cash`
   = `Σ |debtor net|`.
6. Build receipts: pair debtors → creditors **greedy largest-first** so
   `Σ receipts.amount == shortfall`. Each `receipts{debtor, creditor, amount,
   status:'pending'}`.
7. `trips.status = 'closed'`, `closedAt = now`.

Result: pot drained to 0, every unmet dollar tracked as a debtor→creditor receipt.

Edge: `totalClaim == 0` (nobody over-contributed) → no payouts, only receipts for
any debtors; pot should already be ~0.

## Flow 3 — Post-close receipt lifecycle (pull model)

**Debtor pays in:** closed-trip screen shows "You owe $X" → **Pay in** →
`contributions{userId:debtor, amount}` + activity. Reduce that debtor's oldest
`pending` receipt(s); flip to `paid` at 0. Pot cash rises → becomes claimable.

**Creditor pulls:** creditor sees "You're owed $X · $Y ready to claim" where
`ready = min(Σ my pending receipts, potCash)`. **Claim** →
`payouts{kind:'receipt_settle', userId:creditor, amount}` + activity; flip matching
pending receipts to `paid`.

**Settled:** all receipts `paid` and potCash back to 0 → "Settled ✓".

Invariant: debtor pay-in and creditor claim are **two independent steps through the
pot** — never a direct transfer. Consistent with the rest of the app.

## Flow 4 — Unified history (derived read)

Convex query `api.history.list(tripId)` fetches `contributions`, `expenses`,
`payouts`, `receipts` (+ `activity` for non-money events), maps each to:

```typescript
type LedgerRow = {
  id: string;
  ts: number;              // _creationTime
  kind: 'contribution' | 'expense' | 'withdrawal' | 'closeout'
      | 'receipt_settle' | 'receipt_created' | 'reversal' | 'event';
  actor: Id<'users'>;
  amount: number;          // signed: + into pot, − out of pot; 0 for informational
  label: string;
  potBalanceAfter: number; // running fold
};
```

Sort ascending by `ts`, fold `potBalanceAfter` (start 0, `+= amount`), return
descending for display.

Signs: contribution `+`; expense/withdrawal/closeout/receipt_settle `−`;
`receipt_created` and `event` = `0` (informational, no balance move).

UI: extend "RECENT" → full **History** screen behind "See all". Row = icon by
kind, label, signed coloured amount, running-balance chip. Filter chips:
All · In · Out · Receipts. Receipts also surface as status rows
("Sam owes Alex $90 · pending"). This supersedes `activity` for money events;
`activity` remains the raw source for non-money events, folded in as `kind:'event'`.

## Removals & relabels

- **Kill settle-up:** remove the "Settle up" button (`src/app/trip/[id]/index.tsx:193`),
  `src/app/trip/[id]/settle.tsx`, `src/app/trip/[id]/record-payment.tsx`,
  `convex/settle.ts`, `convex/lib/settle.ts`, `transfers` table.
- **Dashboard actions** become: `Add expense` · `Contribute` · `Members` ·
  **`Cash out`**. **Close trip** lives in the `…` menu / settings.
- **`paidBy` fix:** expense rows/detail show **"Paid from kitty"**; keep `paidBy`
  as "Logged by X" caption metadata. Files: `src/app/expense/[id].tsx:79-83`,
  `src/components/ExpenseRow.tsx:65`.
- **Append-only:** expense/contribution delete → soft-delete flag + a `reversal`
  ledger row referencing the original; net math filters reversed pairs. Edit →
  reversal of old + new entry (full trail).

## Reversibility

- **Un-close** allowed only while **zero** payouts/receipts have been settled
  (undo a mistaken close). Once any close-out cash has moved → no un-close; the
  receipt-settle flow must run. Confirm dialog states this.

## Components / files

| Area | File | Change |
|------|------|--------|
| Schema | `convex/schema.ts` | add `payouts`, `receipts`; `trips.status`/`closedAt`; drop `transfers` |
| Close-out math | `convex/lib/closeout.ts` (new) | pure `computeCloseout()` |
| Cash out / close / receipts | `convex/payouts.ts` (new) | `withdraw`, `closeTrip`, `unclose`, `payIn`, `claim` mutations |
| History | `convex/history.ts` (new) | `list` query merging sources |
| Nets/pot | `convex/trips.ts` | subtract payouts in pot cash + net |
| Remove | `convex/settle.ts`, `convex/lib/settle.ts` | delete |
| Dashboard | `src/app/trip/[id]/index.tsx` | swap Settle up → Cash out; Close in menu |
| Cash out screen | `src/app/trip/[id]/cash-out.tsx` (new) | withdrawal UI |
| Close-out screen | `src/app/trip/[id]/close.tsx` (new) | confirm + summary |
| History screen | `src/app/trip/[id]/history.tsx` (new) | unified ledger UI |
| Expense label | `src/app/expense/[id].tsx`, `src/components/ExpenseRow.tsx` | "Paid from kitty" / "Logged by" |
| Remove | `src/app/trip/[id]/settle.tsx`, `record-payment.tsx` | delete |

## Testing

**Pure logic (test-first, highest value)** — `computeCloseout(members, potCash)`:

- All even → no payouts, no receipts, pot 0.
- Surplus, no debtors → creditors paid full, no receipts, pot 0.
- Shortfall → pro-rata payouts; `Σ receipts == shortfall == Σ |debtor net|`.
- Rounding → `Σ payouts == potCash` exactly (remainder to largest claim).
- Single creditor/single debtor; multi/multi greedy pairing determinism.

**Invariants:** after close `potCash == 0`; ledger fold last-row balance == live
potCash; receipt settle → `Σ pending` monotonically decreases, never negative.

**Flow (Convex integration):** withdrawal capped at `min(net, potCash)`,
over-withdraw rejected; close → pay in → claim → all paid → "Settled ✓";
un-close allowed pre-settle, blocked post-settle.

**Green bar:** `npx tsc --noEmit`, `npm run lint`, `npm test`.

## Out of scope

- Crediting expense payers / out-of-pocket expense tracking (stays kitty-funded).
- Direct peer-to-peer settlement (all routed through the kitty).
- Automatic push-claim (pull chosen).
- Multi-currency changes.

## Notes for implementation

- Expo SDK 56 — read `https://docs.expo.dev/versions/v56.0.0/` before writing app
  code (per `AGENTS.md`).
- `round2` lives in `src/lib/settle.ts` + `convex/lib/settle.ts`; when deleting
  `convex/lib/settle.ts`, move `round2` to a surviving util (e.g.
  `convex/lib/money.ts`) rather than losing it.
