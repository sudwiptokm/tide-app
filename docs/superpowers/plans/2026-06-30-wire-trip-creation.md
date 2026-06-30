# Wire Up Trip Creation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `trip/create.tsx` persist a real Convex trip (creator = treasurer, no dummy members) and recompute each member's buy-in as people join.

**Architecture:** The create screen's final step becomes a Review step that calls the existing `trips.create` mutation and navigates to the new trip's detail screen. The `trips.join` mutation recomputes `perPersonTarget` whenever a new member is added, so the per-person buy-in stays correct as the group grows.

**Tech Stack:** Convex (mutations), Expo Router + React Native, TypeScript, Jest (jest-expo).

---

## File Structure

- Modify: `convex/trips.ts` — `join` mutation recomputes `perPersonTarget` after inserting a new membership.
- Modify: `src/app/trip/create.tsx` — replace the fake Members step with a Review step; remove dummy member state; wire `useMutation(api.trips.create)`; navigate to `/trip/[id]` on success.

Testing note: `convex-test` and a React Native testing library are NOT installed. The per-person math is already covered by `src/lib/__tests__/kitty.test.ts` (Task from the prior feature). The mutation change and the screen are verified via `npx tsc --noEmit`, `npm run lint`, and the running app. Do not invent test files requiring uninstalled tooling.

---

## Task 1: Recompute `perPersonTarget` on join

**Files:**
- Modify: `convex/trips.ts` (the `join` mutation, currently ~lines 59-93)

- [ ] **Step 1: Read the current `join` mutation**

Open `convex/trips.ts` and locate the `join` mutation. Its handler currently:
looks up the trip by invite code, returns early if the user is already a member,
otherwise inserts a `memberships` row and an `activity` row, then returns
`trip._id`. Confirm `membersOf` and `round2` are already available in the file
(they are: `membersOf` is an exported helper, `round2` is imported from
`./lib/settle`).

- [ ] **Step 2: Add the recompute after the new membership insert**

In the `join` handler, AFTER the `await ctx.db.insert('memberships', { ... })`
call and BEFORE (or after) the `activity` insert, add:

```ts
    const memberCount = (await membersOf(ctx, trip._id)).length;
    await ctx.db.patch(trip._id, {
      perPersonTarget: round2(trip.kittyTarget / memberCount),
    });
```

This MUST be placed after the membership insert so the new member is counted.
It MUST NOT run on the early-return path (when `existing` is truthy and the
handler returns `trip._id` without inserting) — leave that path untouched.

For reference, the resulting handler tail should look like:

```ts
    await ctx.db.insert('memberships', {
      tripId: trip._id,
      userId: user._id,
      role: 'member',
      displayName: user.displayName,
      initials: user.initials,
      avatarColor: user.avatarColor,
      imageUrl: user.imageUrl,
      payHandle: user.payHandle,
    });
    const memberCount = (await membersOf(ctx, trip._id)).length;
    await ctx.db.patch(trip._id, {
      perPersonTarget: round2(trip.kittyTarget / memberCount),
    });
    await ctx.db.insert('activity', {
      tripId: trip._id,
      actor: user._id,
      kind: 'join',
      text: 'joined the trip',
    });
    return trip._id;
```

(Do not change the early-return `if (existing) return trip._id;` line.)

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: zero errors. (If a Convex dev server is reachable, `npx convex dev --once` also works; if not, rely on tsc — that is expected in this sandbox.)

- [ ] **Step 4: Commit**

```bash
git add convex/trips.ts
git commit -m "feat: recompute perPersonTarget when a member joins"
```

---

## Task 2: Wire the create screen with a Review step

**Files:**
- Modify: `src/app/trip/create.tsx` (full-file replacement)

- [ ] **Step 1: Replace the file contents**

Replace the ENTIRE contents of `src/app/trip/create.tsx` with:

```tsx
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation } from 'convex/react';
import { ChevronLeft } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { AppText } from '@/components/ui/Text';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { round2 } from '@/lib/settle';
import type { Currency } from '@/data/types';
import { useColors } from '@/theme/ThemeProvider';

const STEPS = ['Name', 'Kitty', 'Currency', 'Review'];
// One segment per logical step so the bar matches the "STEP X" label.
const TOTAL_SEGMENTS = STEPS.length;

export default function CreateTrip() {
  const colors = useColors();
  const createTrip = useMutation(api.trips.create);

  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('1800');
  const [currency, setCurrency] = useState<Currency>('£');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const kittyTarget = round2(parseFloat(target) || 0);
  const isLast = step === STEPS.length - 1;
  // Filled segments: one per completed-or-current step (1-based).
  const filled = step + 1;

  const back = () => (step > 0 ? setStep(step - 1) : router.back());

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const id = await createTrip({
        name: name.trim(),
        currency,
        kittyTarget,
        perPersonTarget: kittyTarget, // 1 member at creation; recomputed on join
      });
      router.replace(`/trip/${id}`);
    } catch (e) {
      setError('Could not create the trip. Try again.');
      setBusy(false);
    }
  };

  const onCta = () => {
    if (isLast) submit();
    else setStep(step + 1);
  };

  const ctaDisabled =
    (step === 0 && !name.trim()) || (isLast && (!name.trim() || kittyTarget <= 0));

  return (
    <Screen scroll={false}>
      {/* Back chevron + segmented progress bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 4, marginBottom: 24 }}>
        <Pressable onPress={back} hitSlop={12} style={{ width: 28, height: 28, justifyContent: 'center' }}>
          <ChevronLeft size={26} color={colors.muted} />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8, flex: 1 }}>
          {Array.from({ length: TOTAL_SEGMENTS }).map((_, i) => (
            <View
              key={i}
              style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: i < filled ? colors.sage : colors.well }}
            />
          ))}
        </View>
      </View>

      <AppText
        variant="meta"
        tone="muted"
        weight={700}
        style={{ letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 10 }}
      >
        Step {step + 1} · {STEPS[step]}
      </AppText>

      {step === 0 && (
        <>
          <AppText variant="titleLg" style={{ marginBottom: 6 }}>
            Name your trip
          </AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 24 }}>
            Where are you all off to?
          </AppText>
          <Input label="Trip name" placeholder="Lisbon, slowly" value={name} onChangeText={setName} />
        </>
      )}

      {step === 1 && (
        <>
          <AppText variant="titleLg" style={{ marginBottom: 6 }}>
            Set the kitty
          </AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 24 }}>
            How much should the shared pool hold?
          </AppText>
          <Input label="Kitty target" placeholder="1800" keyboardType="number-pad" value={target} onChangeText={setTarget} />
        </>
      )}

      {step === 2 && (
        <>
          <AppText variant="titleLg" style={{ marginBottom: 6 }}>
            Pick a currency
          </AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 24 }}>
            Every figure reformats to match.
          </AppText>
          <Segmented<Currency>
            value={currency}
            onChange={setCurrency}
            options={[
              { label: '£ GBP', value: '£' },
              { label: '$ USD', value: '$' },
              { label: '€ EUR', value: '€' },
            ]}
          />
        </>
      )}

      {step === 3 && (
        <>
          <AppText variant="titleLg" style={{ marginBottom: 6 }}>
            Ready to set sail?
          </AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 22 }}>
            Check the details — you can invite friends once it's created.
          </AppText>

          <Card style={{ padding: 18, marginBottom: 16, gap: 14 }}>
            <ReviewRow label="Trip" value={name.trim() || '—'} />
            <ReviewRow label="Kitty target" value={money(kittyTarget, currency)} />
            <ReviewRow label="Currency" value={currency} />
          </Card>

          <View style={{ gap: 8 }}>
            <AppText variant="bodySm" tone="muted">
              • You're the treasurer.
            </AppText>
            <AppText variant="bodySm" tone="muted">
              • Invite friends after creating — they chip into the kitty.
            </AppText>
          </View>

          {error ? (
            <AppText variant="bodySm" style={{ color: colors.terracotta, marginTop: 16 }}>
              {error}
            </AppText>
          ) : null}
        </>
      )}

      <View style={{ marginTop: 'auto', paddingTop: 32 }}>
        <Button
          title={isLast ? 'Create trip' : 'Continue'}
          onPress={onCta}
          loading={busy}
          disabled={ctaDisabled}
        />
      </View>
    </Screen>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <AppText variant="bodySm" tone="muted">
        {label}
      </AppText>
      <AppText variant="body" weight={600}>
        {value}
      </AppText>
    </View>
  );
}
```

- [ ] **Step 2: Verify the API and props this file relies on**

Confirm against the real codebase (a wrong assumption here crashes the screen):
- `trips.create` args are `{ name, currency, kittyTarget, perPersonTarget }` — read `convex/trips.ts` `create` mutation. Match exactly.
- `Button` supports `loading` and `disabled` props — `src/app/trip/join.tsx` uses `loading={busy}`; confirm.
- `money` is exported from `@/lib/format`; `round2` from `@/lib/settle`; `Card` accepts a `style` prop; `colors.terracotta` exists in the theme — all are used by `src/app/add/contribution.tsx` / `src/app/trip/[id]/index.tsx`. Confirm.
- `api` from `@/lib/api`, `Currency` from `@/data/types` — confirm import paths.

If any differ, adjust the code to match rather than copying blindly.

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: zero errors referencing `create.tsx`.

- [ ] **Step 4: Lint**

Run: `npm run lint`
Expected: no NEW errors in `create.tsx`. The old imports `Avatar`, `Plus`, `X`,
the `PALETTE`/`friends`/`SAMPLE_ADD` symbols are gone — confirm no
"unused variable" lint errors remain for them (they should all be removed).

- [ ] **Step 5: Commit**

```bash
git add "src/app/trip/create.tsx"
git commit -m "feat: persist a real trip from the create flow"
```

---

## Task 3: End-to-end verification

**Files:** none (verification).

- [ ] **Step 1: Run the unit suite + typecheck**

Run: `npm test` then `npx tsc --noEmit`
Expected: all tests pass (settle + kitty suites); zero type errors.

- [ ] **Step 2: Start the app**

Run: `npx expo start` (open iOS or web). Requires Convex + Clerk configured.

- [ ] **Step 3: Verify create persists**

Sign in → create a trip (name, kitty, currency, Review → Create trip). Confirm:
the app navigates to the new trip's detail screen, the trip shows the name and
kitty you entered, and only you appear as a member (treasurer). Re-open the app
and confirm the trip is still listed (it persisted to Convex).

- [ ] **Step 4: Verify per-person recompute on join**

From the trip, open Invite and copy the code. As a second account, use Join a
trip → enter the code → confirm the buy-in shown reflects `kittyTarget / 2`
(not the full kitty), and after joining, the trip's per-person figure matches
the recomputed split.

- [ ] **Step 5: Final commit (only if verification required fixes)**

```bash
git add -A
git commit -m "fix: trip-creation verification adjustments"
```

(Skip if nothing changed.)

---

## Self-Review

**Spec coverage:**
- Persist real trip via `trips.create` → Task 2. ✓
- Drop dummy members / fake add-row / "assign treasurer" → Task 2 (full rewrite removes `friends`, `SAMPLE_ADD`, member list, dashed row, old CTA suffix). ✓
- Name → Kitty → Currency → Review flow → Task 2 (`STEPS` updated, step 3 is Review). ✓
- Creator = treasurer → handled by existing `trips.create` (inserts creator membership with role `treasurer`); no change needed. ✓
- Seed `perPersonTarget = kittyTarget`, recompute on join → Task 2 (seed) + Task 1 (recompute). ✓
- Land on `/trip/[id]` → Task 2 (`router.replace`). ✓
- Busy/error handling, Create disabled on empty name / non-positive target → Task 2. ✓
- Out-of-scope items (real QR, "Jordan", Universal Links, clipboard) → not touched. ✓

**Placeholder scan:** No TBD/TODO; all code is complete.

**Type consistency:** `createTrip({ name, currency, kittyTarget, perPersonTarget })`
matches `trips.create` args. `round2`/`money`/`Currency` import paths match other
screens. `perPersonTarget` recompute uses `round2(trip.kittyTarget / memberCount)`
identically in Task 1 and the seed comment in Task 2.
