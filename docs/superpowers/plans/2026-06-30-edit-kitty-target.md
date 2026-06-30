# Edit Kitty Target Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the treasurer edit a trip's kitty target after creation, with per-person target auto-recomputed.

**Architecture:** A pure helper computes the per-person figure from a target and member count (unit-tested like `src/lib/settle.ts`). A treasurer-only Convex mutation patches the trip. A new edit screen drives the mutation, reached by tapping the kitty ring on the trip detail screen. Convex reactivity propagates the new figures to all subscribed screens.

**Tech Stack:** Convex (mutations/queries), Expo Router + React Native, TypeScript, Jest (jest-expo).

---

## File Structure

- Create: `src/lib/kitty.ts` — pure `perPersonFromTarget(kittyTarget, memberCount)` helper.
- Create: `src/lib/__tests__/kitty.test.ts` — unit tests for the helper.
- Modify: `convex/trips.ts` — add `updateKittyTarget` mutation.
- Create: `src/app/trip/[id]/edit-kitty.tsx` — treasurer edit screen.
- Modify: `src/app/trip/[id]/index.tsx` — make kitty ring tappable for treasurer.

Testing note: `convex-test` and a React Native testing library are NOT installed.
Only the pure helper is unit-tested (matches the existing `settle.test.ts`
pattern). The mutation, screen, and wiring are verified via `tsc`, `expo lint`,
and the running app — do not invent test files that require uninstalled tooling.

---

## Task 1: Pure per-person helper

**Files:**
- Create: `src/lib/kitty.ts`
- Test: `src/lib/__tests__/kitty.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/__tests__/kitty.test.ts`:

```ts
import { perPersonFromTarget } from '../kitty';

describe('perPersonFromTarget', () => {
  it('divides the target evenly across members', () => {
    expect(perPersonFromTarget(1800, 6)).toBe(300);
  });

  it('rounds to 2 decimals', () => {
    expect(perPersonFromTarget(100, 3)).toBe(33.33);
  });

  it('returns 0 when memberCount is 0 (no divide-by-zero)', () => {
    expect(perPersonFromTarget(1800, 0)).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest src/lib/__tests__/kitty.test.ts`
Expected: FAIL — cannot find module `../kitty`.

- [ ] **Step 3: Write minimal implementation**

Create `src/lib/kitty.ts`:

```ts
/**
 * Per-person kitty target derived from the total target and member count.
 * Pure and unit-testable. The server mirrors this in convex/trips.ts using
 * its own round2 (kept in sync, like src/lib/settle.ts ↔ convex/lib/settle.ts).
 */
import { round2 } from './settle';

export function perPersonFromTarget(kittyTarget: number, memberCount: number): number {
  if (memberCount <= 0) return 0;
  return round2(kittyTarget / memberCount);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest src/lib/__tests__/kitty.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/kitty.ts src/lib/__tests__/kitty.test.ts
git commit -m "feat: add perPersonFromTarget helper"
```

---

## Task 2: Backend mutation `updateKittyTarget`

**Files:**
- Modify: `convex/trips.ts` (add mutation after the `join` mutation, ~line 93)

- [ ] **Step 1: Add the mutation**

In `convex/trips.ts`, after the `join` mutation (ends ~line 93), insert:

```ts
export const updateKittyTarget = mutation({
  args: { tripId: v.id('trips'), kittyTarget: v.number() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const membership = await requireMembership(ctx, args.tripId, user._id);
    if (membership.role !== 'treasurer') {
      throw new Error('Only the treasurer can edit the kitty target');
    }
    if (args.kittyTarget <= 0) {
      throw new Error('Target must be positive');
    }
    const memberCount = (await membersOf(ctx, args.tripId)).length;
    await ctx.db.patch(args.tripId, {
      kittyTarget: args.kittyTarget,
      perPersonTarget: round2(args.kittyTarget / memberCount),
    });
  },
});
```

Note: `requireUser`, `requireMembership`, `membersOf`, `round2` are already
imported / defined in this file (`round2` from `./lib/settle`). `memberCount`
is always ≥ 1 because the creator is a member, so no divide-by-zero.

- [ ] **Step 2: Verify it typechecks and Convex accepts it**

Run: `npx convex dev --once`
Expected: compiles and pushes with no errors; `api.trips.updateKittyTarget`
appears in `convex/_generated/api.d.ts`.

If `convex dev` cannot reach the deployment in this environment, fall back to:
Run: `npx tsc --noEmit -p convex` (or the project tsconfig)
Expected: no type errors in `convex/trips.ts`.

- [ ] **Step 3: Commit**

```bash
git add convex/trips.ts convex/_generated
git commit -m "feat: add updateKittyTarget treasurer mutation"
```

---

## Task 3: Edit screen

**Files:**
- Create: `src/app/trip/[id]/edit-kitty.tsx`

- [ ] **Step 1: Create the screen**

Create `src/app/trip/[id]/edit-kitty.tsx`:

```tsx
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { X } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { perPersonFromTarget } from '@/lib/kitty';
import { api, type Id } from '@/lib/api';
import { money } from '@/lib/format';
import { round2 } from '@/lib/settle';
import { useColors } from '@/theme/ThemeProvider';

export default function EditKitty() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;

  const data = useQuery(api.trips.get, { tripId });
  const updateKittyTarget = useMutation(api.trips.updateKittyTarget);

  const [targetStr, setTargetStr] = useState<string | null>(null);

  if (!data) {
    return (
      <Screen>
        <Header onClose={() => router.back()} />
        <AppText variant="body" tone="muted">Loading…</AppText>
      </Screen>
    );
  }

  const { trip, members, currentUserId } = data;
  const isTreasurer =
    members.find((m) => m.userId === currentUserId)?.role === 'treasurer';

  if (!isTreasurer) {
    return (
      <Screen>
        <Header onClose={() => router.back()} />
        <AppText variant="body" tone="muted">
          Only the treasurer can edit the kitty target.
        </AppText>
      </Screen>
    );
  }

  // Initialize the field from the current target on first render with data.
  const value = targetStr ?? String(trip.kittyTarget);
  const target = round2(parseFloat(value) || 0);
  const perPerson = perPersonFromTarget(target, members.length);

  const save = async () => {
    await updateKittyTarget({ tripId, kittyTarget: target });
    router.back();
  };

  return (
    <Screen>
      <Header onClose={() => router.back()} title="Edit kitty target" />
      <AppText variant="body" tone="muted" style={{ marginBottom: 24 }}>
        How much should the shared pool hold?
      </AppText>
      <Input
        label="Kitty target"
        placeholder="1800"
        keyboardType="number-pad"
        value={value}
        onChangeText={setTargetStr}
      />
      <AppText variant="bodySm" tone="muted" style={{ marginTop: 14 }}>
        {money(perPerson, trip.currency)} each · split across {members.length}
      </AppText>
      <View style={{ marginTop: 'auto', paddingTop: 32 }}>
        <Button title="Save" onPress={save} disabled={target <= 0} />
      </View>
    </Screen>
  );
}

function Header({ onClose, title }: { onClose: () => void; title?: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
      <AppText variant="title">{title ?? 'Edit kitty target'}</AppText>
      <Pressable onPress={onClose} hitSlop={12}>
        <X size={24} color={colors.muted} />
      </Pressable>
    </View>
  );
}
```

Note: imports (`Screen`, `Input`, `Button`, `AppText`, `money`, `round2`,
`api`, `Id`, `useColors`) match usages in `src/app/add/contribution.tsx` and
`src/app/trip/create.tsx`. Verify `money` is exported from `@/lib/format` (it is,
used in `contribution.tsx`).

- [ ] **Step 2: Verify it typechecks**

Run: `npx tsc --noEmit`
Expected: no errors referencing `edit-kitty.tsx`.

- [ ] **Step 3: Lint**

Run: `npm run lint`
Expected: no new errors for `edit-kitty.tsx`. (Remove the unused `colors` in
`EditKitty` if the linter flags it — it is only needed in `Header`.)

- [ ] **Step 4: Commit**

```bash
git add src/app/trip/[id]/edit-kitty.tsx
git commit -m "feat: add edit-kitty screen"
```

---

## Task 4: Entry point — tappable kitty ring

**Files:**
- Modify: `src/app/trip/[id]/index.tsx` (kitty ring block ~lines 69-71)

- [ ] **Step 1: Derive treasurer status**

In `src/app/trip/[id]/index.tsx`, find where `members` and `currentUserId` come
from the `api.trips.get` query result (the component already destructures the
query data to render members). Add, near that destructuring:

```tsx
const isTreasurer =
  members.find((m) => m.userId === currentUserId)?.role === 'treasurer';
```

If `currentUserId` is not already destructured from the query result, add it to
the destructuring (the `trips.get` query returns `currentUserId`).

- [ ] **Step 2: Wrap the kitty ring in a Pressable for treasurer**

Replace the kitty ring block (currently ~lines 69-71):

```tsx
      <View style={{ alignItems: 'center', marginBottom: 6 }}>
        <KittyRing spent={spent} total={collected} currency={currency} />
      </View>
```

with:

```tsx
      <View style={{ alignItems: 'center', marginBottom: 6 }}>
        {isTreasurer ? (
          <Pressable onPress={() => router.push(`/trip/${id}/edit-kitty`)} hitSlop={8}>
            <KittyRing spent={spent} total={collected} currency={currency} />
          </Pressable>
        ) : (
          <KittyRing spent={spent} total={collected} currency={currency} />
        )}
      </View>
```

Note: `Pressable` and `router` are already imported in this file (used at
lines 54, 116, 189). `id` is the route param already in scope.

- [ ] **Step 3: Verify it typechecks**

Run: `npx tsc --noEmit`
Expected: no errors referencing `index.tsx`.

- [ ] **Step 4: Lint**

Run: `npm run lint`
Expected: no new errors.

- [ ] **Step 5: Commit**

```bash
git add src/app/trip/[id]/index.tsx
git commit -m "feat: open edit-kitty by tapping the kitty ring (treasurer)"
```

---

## Task 5: End-to-end verification in the app

**Files:** none (manual verification).

- [ ] **Step 1: Run the full unit test suite**

Run: `npm test`
Expected: all tests pass, including the new `kitty.test.ts`.

- [ ] **Step 2: Start the app**

Run: `npx expo start` (then open iOS/web).

- [ ] **Step 3: Verify treasurer flow**

As the trip creator (treasurer): open a trip → tap the kitty ring → edit screen
opens prefilled with the current target. Change the value, observe the
"X each" preview update, tap Save. Trip detail and the contribution screen's
progress bar reflect the new target / per-person figure.

- [ ] **Step 4: Verify non-treasurer is blocked**

As a non-treasurer member: confirm the kitty ring is not tappable (no
navigation). If the screen is reached directly via URL, it shows the
"Only the treasurer can edit" message.

- [ ] **Step 5: Final commit (if any verification fixes were needed)**

```bash
git add -A
git commit -m "fix: edit-kitty verification adjustments"
```

(Skip if no changes were needed.)

---

## Self-Review

**Spec coverage:**
- Treasurer-only permission → Task 2 (mutation guard) + Task 4 (UI gate) + Task 3 (screen backstop). ✓
- perPersonTarget auto-recompute → Task 1 (helper) + Task 2 (server patch). ✓
- Entry via tapping kitty ring → Task 4. ✓
- Live propagation via Convex reactivity → inherent; verified Task 5 Step 3. ✓
- Edge cases (div-by-zero, ≤0, non-treasurer) → Task 1 test, Task 2 guards, Task 3/4 gates. ✓
- Out-of-scope items (name/currency edit, activity log, manual per-person) → not implemented. ✓

**Placeholder scan:** No TBD/TODO; all code blocks complete.

**Type consistency:** `perPersonFromTarget(kittyTarget, memberCount)` signature
identical in Task 1, 3. `updateKittyTarget({ tripId, kittyTarget })` identical
in Task 2, 3. `isTreasurer` derivation identical in Task 3, 4.
