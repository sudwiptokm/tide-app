# Final Split Ledger Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Final split" screen, reachable from a dashboard tile when a trip is closed, showing every member's final position (who owes / who gets money back and how much).

**Architecture:** Position = `contributed − share` (payouts excluded) so numbers stay meaningful after a trip is fully settled. Built entirely client-side from the existing `trips.get` (per-member `contributed`, trip `spent`/`collected`) and `expenses.list` (`shares`) queries via a new pure helper `buildLedger` in `src/lib/derive.ts`. No backend query and no schema change (this refines the spec, which proposed a `trips.ledger` query — the pure helper reuses the already-tested `memberShareTotal` and avoids a redundant round trip).

**Tech Stack:** Expo Router, React Native, Convex (read-only via existing queries), Jest (jest-expo preset). Pure logic unit-tested in `src/lib/__tests__/`.

---

## File Structure

- `src/lib/derive.ts` (modify) — add pure `LedgerRow` type + `buildLedger()`.
- `src/lib/__tests__/derive.test.ts` (create) — unit tests for `buildLedger`.
- `src/app/trip/[id]/ledger.tsx` (create) — the read-only "Final split" screen.
- `src/app/trip/[id]/index.tsx` (modify) — add the "Final split" quick-action tile when `status === 'closed'`.

---

## Task 1: Pure `buildLedger` helper

**Files:**
- Modify: `src/lib/derive.ts`
- Test: `src/lib/__tests__/derive.test.ts` (create)

Position excludes payouts on purpose: after a trip settles, live nets go to
zero, but `contributed − share` still shows who was over/under their share.
Reuses the existing `memberShareTotal` for the share sum. Rows sort by
position descending (receivers first, then owers).

- [ ] **Step 1: Write the failing test**

Create `src/lib/__tests__/derive.test.ts`:

```typescript
import { buildLedger } from '../derive';
import type { Expense, Member } from '@/data/types';

const member = (userId: string, contributed: number): Member =>
  ({
    userId,
    displayName: userId,
    initials: userId.slice(0, 2).toUpperCase(),
    avatarColor: '#000',
    role: 'member',
    contributed,
  } as Member);

const expense = (shares: { userId: string; amount: number }[]): Expense =>
  ({
    id: 'e',
    tripId: 't',
    title: 'x',
    category: 'Food',
    amount: shares.reduce((a, s) => a + s.amount, 0),
    paidBy: shares[0].userId,
    splitType: 'equal',
    shares,
  } as Expense);

describe('buildLedger', () => {
  it('position = contributed - share, sorted receivers first', () => {
    // Two members split a £100 expense equally (£50 each).
    // A paid £100 in, B paid £0 in.
    const members = [member('A', 100), member('B', 0)];
    const expenses = [
      expense([
        { userId: 'A', amount: 50 },
        { userId: 'B', amount: 50 },
      ]),
    ];
    const rows = buildLedger(members, expenses);

    // Sorted by position desc: A (+50) before B (-50).
    expect(rows.map((r) => r.userId)).toEqual(['A', 'B']);
    expect(rows[0]).toMatchObject({ userId: 'A', contributed: 100, share: 50, position: 50 });
    expect(rows[1]).toMatchObject({ userId: 'B', contributed: 0, share: 50, position: -50 });
  });

  it('positions sum to zero across the group', () => {
    const members = [member('A', 90), member('B', 30), member('C', 0)];
    const expenses = [
      expense([
        { userId: 'A', amount: 40 },
        { userId: 'B', amount: 40 },
        { userId: 'C', amount: 40 },
      ]),
    ];
    const rows = buildLedger(members, expenses);
    const sum = rows.reduce((a, r) => a + r.position, 0);
    expect(Math.abs(sum)).toBeLessThan(0.005);
  });

  it('a member square with their share has position ~0', () => {
    const members = [member('A', 50), member('B', 50)];
    const expenses = [
      expense([
        { userId: 'A', amount: 50 },
        { userId: 'B', amount: 50 },
      ]),
    ];
    const rows = buildLedger(members, expenses);
    expect(rows.every((r) => Math.abs(r.position) < 0.005)).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest src/lib/__tests__/derive.test.ts`
Expected: FAIL — `buildLedger is not a function` (not yet exported).

- [ ] **Step 3: Write minimal implementation**

Append to `src/lib/derive.ts` (after `memberShareTotal`, which it reuses):

```typescript
export type LedgerRow = {
  member: Member;
  contributed: number;
  share: number;
  /** contributed − share. positive = gets money back, negative = owes. */
  position: number;
};

/**
 * Final positions for every member, payouts excluded, so the numbers stay
 * meaningful after a trip is fully settled. Sorted receivers-first.
 */
export function buildLedger(members: Member[], expenses: Expense[]): LedgerRow[] {
  return members
    .map((member) => {
      const share = memberShareTotal(member.userId, expenses);
      return {
        member,
        contributed: round2(member.contributed),
        share,
        position: round2(member.contributed - share),
      };
    })
    .sort((a, b) => b.position - a.position);
}
```

`round2` and `Member`/`Expense` are already imported at the top of `derive.ts`
(`round2` from `./settle`, types from `@/data/types`). No new imports needed.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest src/lib/__tests__/derive.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/derive.ts src/lib/__tests__/derive.test.ts
git commit -m "feat: add buildLedger helper for final-split positions"
```

---

## Task 2: "Final split" ledger screen

**Files:**
- Create: `src/app/trip/[id]/ledger.tsx`

Read-only screen. No mutations, no CTA. Reuses `trips.get` (members with
`contributed`, trip `spent`/`collected`/`currency`, `settled`) and
`expenses.list` (shares). Layout follows `balances.tsx` (per-member bar) and
`recap.tsx` (status pill + summary stat cards).

There is no test step — this is presentational; the logic it depends on is
covered by Task 1.

- [ ] **Step 1: Write the screen**

Create `src/app/trip/[id]/ledger.tsx`:

```tsx
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from 'convex/react';

import { Avatar } from '@/components/ui/Avatar';
import { BackButton } from '@/components/ui/BackButton';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { buildLedger, type LedgerRow } from '@/lib/derive';
import { money } from '@/lib/format';
import { useColors } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

const EPS = 0.005;

export default function Ledger() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, { tripId });
  const expenses = useQuery(api.expenses.list, { tripId });

  if (data === undefined || expenses === undefined) {
    return (
      <Screen>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BackButton />
          <AppText variant="titleLg">Final split</AppText>
        </View>
        <AppText variant="bodySm" tone="muted" style={{ marginTop: 24 }}>
          Loading…
        </AppText>
      </Screen>
    );
  }

  const currency = data.trip.currency;
  const settled = data.trip.settled;
  const rows = buildLedger(data.members, expenses as unknown as Parameters<typeof buildLedger>[1]);
  const perHead = data.spent / Math.max(data.members.length, 1);
  const maxMag = Math.max(...rows.map((r) => Math.abs(r.position)), 1);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BackButton />
        <AppText variant="titleLg">Final split</AppText>
      </View>

      {/* status pill */}
      <View style={{ alignItems: 'center', marginTop: 14, marginBottom: 18 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7,
            paddingVertical: 7,
            paddingHorizontal: 14,
            borderRadius: radius.pill,
            backgroundColor: settled ? colors.sageBg : colors.well,
          }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: settled ? colors.sage : colors.muted,
            }}
          />
          <AppText
            variant="bodySm"
            weight={600}
            style={{ color: settled ? colors.sage : colors.muted }}
          >
            {settled ? 'Settled · everyone even' : 'Trip closed · settling up'}
          </AppText>
        </View>
      </View>

      {/* summary */}
      <Card style={{ flexDirection: 'row', marginBottom: 20, paddingVertical: 16 }}>
        <Stat label="Total spent" value={money(data.spent, currency)} />
        <Stat label="Collected" value={money(data.collected, currency)} />
        <Stat label="Per person" value={money(perHead, currency)} />
      </Card>

      {/* per-member rows */}
      <View style={{ gap: 22 }}>
        {rows.map((r) => (
          <LedgerBar key={r.member.userId} row={r} currency={currency} maxMag={maxMag} />
        ))}
      </View>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      <AppText variant="meta" tone="muted">
        {label}
      </AppText>
      <AppText variant="money" style={{ fontSize: 18, color: colors.ink }}>
        {value}
      </AppText>
    </View>
  );
}

function LedgerBar({
  row,
  currency,
  maxMag,
}: {
  row: LedgerRow;
  currency: Parameters<typeof money>[1];
  maxMag: number;
}) {
  const colors = useColors();
  const { member, contributed, share, position } = row;
  const positive = position > EPS;
  const negative = position < -EPS;
  const pct = Math.min(Math.abs(position) / maxMag, 1);
  const fillColor = positive ? colors.sage : negative ? colors.terracotta : colors.dim;
  const amountColor = positive ? colors.sage : negative ? colors.terracotta : colors.dim;
  const sign = positive ? '+' : negative ? '−' : '';

  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 }}>
          <Avatar
            initials={member.initials}
            color={member.avatarColor}
            imageUrl={member.imageUrl}
            size={38}
            treasurer={member.role === 'treasurer'}
          />
          <View style={{ flex: 1 }}>
            <AppText variant="body" weight={600} style={{ fontSize: 17 }}>
              {member.displayName}
              {member.role === 'treasurer' ? ' 👑' : ''}
            </AppText>
            <AppText variant="meta" tone="muted">
              paid {money(contributed, currency)} · share {money(share, currency)}
            </AppText>
          </View>
        </View>
        <AppText style={{ fontFamily: fonts.display, fontSize: 21, letterSpacing: -0.3, color: amountColor }}>
          {positive || negative ? `${sign}${money(Math.abs(position), currency)}` : `${money(0, currency)} · even`}
        </AppText>
      </View>

      <View
        style={{
          height: 11,
          backgroundColor: colors.well,
          borderRadius: 999,
          overflow: 'hidden',
          flexDirection: 'row',
          justifyContent: positive ? 'flex-end' : 'flex-start',
        }}
      >
        {positive || negative ? (
          <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: fillColor, borderRadius: 999 }} />
        ) : (
          <View style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 2, backgroundColor: colors.dim }} />
        )}
      </View>
    </View>
  );
}
```

Note: `data.members` (from `trips.get`) carries the runtime fields
`buildLedger` needs (`userId`, `contributed`, `initials`, `avatarColor`,
`imageUrl`, `role`, `displayName`). The `as unknown as` cast bridges the
Convex return type to the `Expense[]`/`Member[]` app types, matching how
`recap.tsx`/`balances.tsx` consume the same query shape. If `data.members`
already satisfies `Member[]` without complaint, drop the cast on that arg.

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors referencing `ledger.tsx`.

- [ ] **Step 3: Commit**

```bash
git add src/app/trip/[id]/ledger.tsx
git commit -m "feat: add Final split ledger screen"
```

---

## Task 3: Dashboard "Final split" tile

**Files:**
- Modify: `src/app/trip/[id]/index.tsx`

Add a quick-action tile to the existing grid, visible only when the trip is
closed. `Scale` icon is already imported in this file.

- [ ] **Step 1: Add the tile**

In `src/app/trip/[id]/index.tsx`, the quick-action grid currently reads:

```tsx
        {status !== 'closed' ? (
          <>
            <QuickAction label="Add expense" icon={<Plus size={20} color={colors.terracotta} />} bg={colors.terraBg} onPress={() => router.push(`/add/expense?tripId=${id}`)} />
            <QuickAction label="Contribute" icon={<ArrowUp size={20} color={colors.sage} />} bg={colors.sageBg} onPress={() => router.push(`/add/contribution?tripId=${id}`)} />
          </>
        ) : null}
        <QuickAction label="Members" icon={<Users size={20} color={colors.dusk} />} bg={colors.duskBg} onPress={() => router.push(`/trip/${id}/members`)} />
        <QuickAction label="Cash out" icon={<ArrowUp size={20} color={colors.gold} />} bg={colors.well} onPress={() => router.push(`/trip/${id}/cash-out`)} />
```

Add a closed-only "Final split" tile immediately after the Cash out tile:

```tsx
        <QuickAction label="Cash out" icon={<ArrowUp size={20} color={colors.gold} />} bg={colors.well} onPress={() => router.push(`/trip/${id}/cash-out`)} />
        {status === 'closed' ? (
          <QuickAction label="Final split" icon={<Scale size={20} color={colors.dusk} />} bg={colors.duskBg} onPress={() => router.push(`/trip/${id}/ledger`)} />
        ) : null}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors. (`Scale` is already imported at line 7.)

- [ ] **Step 3: Commit**

```bash
git add src/app/trip/[id]/index.tsx
git commit -m "feat: link Final split tile from closed-trip dashboard"
```

---

## Task 4: Full verification

- [ ] **Step 1: Run the whole test suite**

Run: `npx jest`
Expected: all pass, including the new `derive.test.ts`.

- [ ] **Step 2: Typecheck the project**

Run: `npx tsc --noEmit`
Expected: clean (no new errors).

- [ ] **Step 3: Manual smoke (Expo)**

Run: `npx expo start` and in the app:
1. Open an **open** trip → confirm no "Final split" tile.
2. Close a trip mid-settlement → tile appears → open it → positions are
   non-zero and sum to zero; pill reads "Trip closed · settling up".
3. Fully settle → positions unchanged (still meaningful); pill flips to
   "Settled · everyone even".
```

---

## Notes on spec deviations

- Spec proposed a `convex/trips.ledger` query. Implemented client-side via
  `buildLedger` in `derive.ts` instead — reuses the already-tested
  `memberShareTotal`, needs no schema/query, and pulls from queries the
  screen already loads. Same result (`position = contributed − share`).
- `balances.tsx` and `recap.tsx` remain orphaned and untouched, per spec.
