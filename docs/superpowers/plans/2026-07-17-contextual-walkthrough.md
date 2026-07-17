# Contextual Walkthrough (Next-Step Hint Card) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a single calm "what's next" hint card on the trip screen that guides users through invite → pool kitty → log expense → settle, auto-advancing and vanishing as they act.

**Architecture:** Pure client-side derived state — no backend, no persistence. A `nextTripStep` predicate reads already-queried trip data and returns the earliest incomplete step (or null). A `TripNextStepCard` renders the matching copy/CTA, mounted once on the trip index above the kitty ring.

**Tech Stack:** React Native · Expo SDK 56 · expo-router (typedRoutes ON) · Convex (read-only, existing queries) · Jest (jest-expo)

**Spec:** `docs/superpowers/specs/2026-07-17-contextual-walkthrough-design.md`

---

## File Structure

- `src/lib/tripSteps.ts` — CREATE: `nextTripStep` predicate + `TripStep` type. One responsibility: decide the step.
- `src/lib/__tests__/tripSteps.test.ts` — CREATE: predicate tests.
- `src/components/TripNextStepCard.tsx` — CREATE: the hint card UI (copy + CTA + blob), navigation via a `switch` on step.
- `src/app/trip/[id]/index.tsx` — MODIFY: derive `nextStep`, mount the card above the kitty ring.

---

## Task 1: `nextTripStep` predicate (TDD)

Strict TDD: failing test first, confirm fail, implement, confirm pass.

**Files:**
- Create: `src/lib/tripSteps.ts`
- Test: `src/lib/__tests__/tripSteps.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/__tests__/tripSteps.test.ts`:

```ts
import { nextTripStep } from '../tripSteps';

describe('nextTripStep', () => {
  // A fully-onboarded, healthy, open trip: no nudge.
  const healthy = { status: 'open' as const, memberCount: 3, collected: 100, expenseCount: 4, remaining: 60 };

  it('returns null for a closed trip regardless of other fields', () => {
    expect(nextTripStep({ ...healthy, status: 'closed', memberCount: 1, collected: 0, expenseCount: 0, remaining: 0 })).toBeNull();
  });

  it('returns invite when the user is the only member', () => {
    expect(nextTripStep({ ...healthy, memberCount: 1 })).toBe('invite');
  });

  it('returns kitty when members exist but nothing is collected', () => {
    expect(nextTripStep({ ...healthy, memberCount: 3, collected: 0 })).toBe('kitty');
  });

  it('returns expense when funded but no expenses logged', () => {
    expect(nextTripStep({ ...healthy, collected: 100, expenseCount: 0, remaining: 100 })).toBe('expense');
  });

  it('returns settle when funded, has expenses, and kitty is below 20% left', () => {
    expect(nextTripStep({ ...healthy, collected: 100, expenseCount: 4, remaining: 15 })).toBe('settle');
  });

  it('returns null when funded, has expenses, and kitty is healthy (>= 20%)', () => {
    expect(nextTripStep({ ...healthy, collected: 100, expenseCount: 4, remaining: 20 })).toBeNull();
  });

  it('prefers the earliest unmet step (invite over a low-kitty settle)', () => {
    expect(nextTripStep({ status: 'open', memberCount: 1, collected: 100, expenseCount: 4, remaining: 5 })).toBe('invite');
  });

  it('treats undefined status as open', () => {
    expect(nextTripStep({ memberCount: 1, collected: 0, expenseCount: 0, remaining: 0 })).toBe('invite');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx jest src/lib/__tests__/tripSteps.test.ts`
Expected: FAIL — "Cannot find module '../tripSteps'".

- [ ] **Step 3: Write the minimal implementation**

Create `src/lib/tripSteps.ts`:

```ts
export type TripStep = 'invite' | 'kitty' | 'expense' | 'settle';

/**
 * The single earliest incomplete onboarding step for a trip, or null when the
 * trip needs no nudge. Pure — mirrors the derive-and-test pattern of feedback.ts.
 * Priority is first-match-wins in the order below.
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
  // (<20% left) — the same "low" signal index.tsx already computes. The
  // collected > 0 guard also prevents divide-by-zero (collected === 0 already
  // returned 'kitty' above).
  if (args.collected > 0 && args.remaining / args.collected < 0.2) return 'settle';
  return null;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx jest src/lib/__tests__/tripSteps.test.ts`
Expected: PASS — 8 passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/tripSteps.ts src/lib/__tests__/tripSteps.test.ts
git commit -m "feat: nextTripStep predicate + tests"
```

---

## Task 2: `TripNextStepCard` component

Reuses the `GuideBanner` visual language (`Card` + `BlobShape` + title/body + a CTA `Button`).
Because expo-router typedRoutes is ON, navigation uses inline template literals in a `switch`
(a `string` variable would not satisfy the `Href` type) — matching the existing pattern in
`src/app/trip/[id]/index.tsx` (e.g. `router.push(\`/trip/${id}/invite\`)`).

**Files:**
- Create: `src/components/TripNextStepCard.tsx`

- [ ] **Step 1: Create the component**

Create `src/components/TripNextStepCard.tsx`:

```tsx
import { View } from 'react-native';
import { router } from 'expo-router';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { BlobShape } from '@/components/ui/GuideScene';
import { AppText } from '@/components/ui/Text';
import type { Id } from '@/lib/api';
import type { TripStep } from '@/lib/tripSteps';

type Copy = { title: string; body: string; cta: string; c1: string; c2: string };

// Copy + blob palette per step. Colours come from the onboarding-scene palette.
const COPY: Record<TripStep, Copy> = {
  invite: {
    title: 'Invite your friends',
    body: 'Share the trip code so your group can join.',
    cta: 'Invite',
    c1: '#9CC0A7',
    c2: '#5E8C72',
  },
  kitty: {
    title: 'Pool the shared kitty',
    body: 'Everyone chips in up front — add your first contribution.',
    cta: 'Contribute',
    c1: '#F0D7BC',
    c2: '#D89F73',
  },
  expense: {
    title: 'Log your first expense',
    body: 'Tap to log a cost — Tide splits it across the group.',
    cta: 'Add expense',
    c1: '#A9BBD6',
    c2: '#8FA6C7',
  },
  settle: {
    title: "Settle up when you're ready",
    body: "The kitty's running low. Close the trip to square everyone up.",
    cta: 'Settle up',
    c1: '#C7A6C1',
    c2: '#B58AAE',
  },
};

export function TripNextStepCard({ step, tripId }: { step: TripStep; tripId: Id<'trips'> }) {
  const copy = COPY[step];

  const go = () => {
    switch (step) {
      case 'invite':
        router.push(`/trip/${tripId}/invite`);
        break;
      case 'kitty':
        router.push(`/add/contribution?tripId=${tripId}`);
        break;
      case 'expense':
        router.push(`/add/expense?tripId=${tripId}`);
        break;
      case 'settle':
        router.push(`/trip/${tripId}/close`);
        break;
    }
  };

  return (
    <Card style={{ marginBottom: 18, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
          <BlobShape size={40} c1={copy.c1} c2={copy.c2} organic gid={`next-step-${step}`} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="body" weight={600}>
            {copy.title}
          </AppText>
          <AppText variant="bodySm" tone="muted">
            {copy.body}
          </AppText>
        </View>
      </View>
      <Button title={copy.cta} onPress={go} />
    </Card>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: PASS. (`BlobShape` takes `{ size, c1, c2, organic?, gid }`; `Card` takes `{ children, style, onPress?, padded?, elevated? }`; `Button` takes `{ title, onPress, ... }`; `AppText` supports `variant="body"|"bodySm"`, `weight`, `tone="muted"` — all verified against source. `router.push` with inline template literals satisfies typedRoutes because those routes exist.)

- [ ] **Step 3: Commit**

```bash
git add src/components/TripNextStepCard.tsx
git commit -m "feat: TripNextStepCard hint component"
```

---

## Task 3: Mount the card on the trip screen

**Files:**
- Modify: `src/app/trip/[id]/index.tsx`

- [ ] **Step 1: Add imports**

In `src/app/trip/[id]/index.tsx`, add to the existing import block (near the other `@/components` and `@/lib` imports):

```tsx
import { TripNextStepCard } from '@/components/TripNextStepCard';
import { nextTripStep } from '@/lib/tripSteps';
```

- [ ] **Step 2: Derive the step**

The component already destructures trip data at line 47:
`const { trip, members, collected, spent, remaining, myNet, currentUserId, status } = data;`
and queries `const expenses = useQuery(api.expenses.list, { tripId });` near the top.

Immediately after the `low` computation (`const low = collected > 0 && remaining / collected < 0.2;`, around line 50), add:

```tsx
  const nextStep =
    expenses === undefined
      ? null
      : nextTripStep({
          status,
          memberCount: members.length,
          collected,
          expenseCount: expenses.length,
          remaining,
        });
```

- [ ] **Step 3: Render the card above the kitty ring**

In the JSX, find the kitty-ring wrapper (around line 107):
```tsx
      <View style={{ alignItems: 'center', marginBottom: 6 }}>
        {isTreasurer ? (
```
Insert the card immediately BEFORE that `<View>`:

```tsx
      {nextStep ? <TripNextStepCard step={nextStep} tripId={tripId} /> : null}

      <View style={{ alignItems: 'center', marginBottom: 6 }}>
        {isTreasurer ? (
```

Note: `nextStep` is `null` when `status === 'closed'`, so it never collides with the existing
"Trip closed" banner above.

- [ ] **Step 4: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: tsc PASS. Lint: no NEW errors attributable to this change (the repo has a pre-existing
lint-error baseline; this change adds none — it introduces no effects or refs).

- [ ] **Step 5: Full test run**

Run: `npx jest`
Expected: PASS — existing suites plus `tripSteps.test.ts` all green.

- [ ] **Step 6: Commit**

```bash
git add src/app/trip/[id]/index.tsx
git commit -m "feat: mount next-step hint card on trip screen"
```

---

## Task 4: Manual verification

- [ ] **Step 1: Run the app**

Run `npx convex dev` (one terminal) and `npm run ios` (another).

- [ ] **Step 2: Walk the sequence**

Create a fresh trip (only you) → card shows **Invite**. Add/mock a second member → card shows
**Pool the kitty**. Add a contribution → card shows **Log your first expense**. Log an expense →
card disappears (healthy kitty). Spend the kitty below 20% remaining → card shows **Settle up**.
Close the trip → card gone. Each CTA routes to the correct screen (invite / contribution /
expense / close).

---

## Self-Review Notes

- **Spec coverage:** predicate with the exact four steps + closed/low gates (Task 1); component
  copy/route/palette table (Task 2); mount above kitty ring, null-when-closed (Task 3); manual
  walk (Task 4). No backend/persistence — matches spec. Out-of-scope items (manual dismiss,
  coachmarks, home changes) intentionally absent.
- **Type consistency:** `TripStep` union defined in Task 1 is imported and keyed exhaustively in
  Task 2's `COPY` record and `switch`; `nextTripStep` arg shape in Task 1 matches the call site in
  Task 3 (`status`, `memberCount`, `collected`, `expenseCount`, `remaining`).
- **typedRoutes:** navigation uses inline template literals (not a `string` var) so the four
  existing routes satisfy `Href`.
