# Usage Guide + Home Banner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a dedicated 5-step "How to use Tide" walkthrough screen reachable from Profile, plus a dismissable home banner that points new users to it.

**Architecture:** New Expo Router screen `/settings/guide` renders paged animated steps built from blob primitives shared with `onboarding.tsx`. Dismiss state persists on the Convex user doc. Home banner shows only at 0 trips and not-yet-dismissed, gated by a pure helper.

**Tech Stack:** Expo Router, React Native, Convex (schema + mutation + reactive query), Clerk, react-native-svg, lucide-react-native. Design system: `Card`, `Row`, `Screen`, `AppText`, `Button`, `BackButton`; `tokens.ts`.

---

## File Structure

- `convex/schema.ts` — modify: add optional `guideBannerDismissed` to `users`.
- `convex/users.ts` — modify: add `dismissGuideBanner` mutation.
- `src/lib/guide.ts` — create: pure `shouldShowGuideBanner` gate helper.
- `src/lib/__tests__/guide.test.ts` — create: unit tests for the gate.
- `src/components/ui/GuideScene.tsx` — create: shared blob primitives (`Blob`, `BlobShape`, `CoinBlob`, types).
- `src/app/onboarding.tsx` — modify: import primitives from `GuideScene` instead of local defs.
- `src/app/settings/guide.tsx` — create: the 5-step walkthrough screen.
- `src/components/ui/GuideBanner.tsx` — create: dumb dismissable banner.
- `src/app/(tabs)/profile.tsx` — modify: add "How to use Tide" row.
- `src/app/(tabs)/index.tsx` — modify: wire banner + mutation + gate.

---

## Task 1: Convex — persist dismissal

**Files:**
- Modify: `convex/schema.ts:22-30` (users table)
- Modify: `convex/users.ts` (add mutation near other user mutations)

- [ ] **Step 1: Add the schema field**

In `convex/schema.ts`, the `users` table currently ends with `payHandle: v.optional(v.string()),`. Add one line before the closing `})`:

```ts
  users: defineTable({
    tokenIdentifier: v.string(),
    displayName: v.string(),
    email: v.optional(v.string()),
    initials: v.string(),
    avatarColor: v.string(),
    imageUrl: v.optional(v.string()),
    payHandle: v.optional(v.string()),
    guideBannerDismissed: v.optional(v.boolean()),
  }).index('by_token', ['tokenIdentifier']),
```

Optional field → existing rows need no backfill; absent = not dismissed.

- [ ] **Step 2: Add the mutation**

In `convex/users.ts`, append this mutation (uses the existing `requireUser` helper and already-imported `mutation`):

```ts
/** Mark the home usage-guide banner as dismissed for the current user. */
export const dismissGuideBanner = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    await ctx.db.patch(user._id, { guideBannerDismissed: true });
  },
});
```

- [ ] **Step 3: Verify Convex typechecks / regenerates**

Run: `npx convex codegen`
Expected: completes without error; `api.users.dismissGuideBanner` becomes available in `_generated`.

- [ ] **Step 4: Commit**

```bash
git add convex/schema.ts convex/users.ts convex/_generated
git commit -m "feat(convex): persist guide-banner dismissal on user"
```

---

## Task 2: Banner visibility gate (pure helper, TDD)

**Files:**
- Create: `src/lib/guide.ts`
- Test: `src/lib/__tests__/guide.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/__tests__/guide.test.ts`:

```ts
import { shouldShowGuideBanner } from '../guide';

describe('shouldShowGuideBanner', () => {
  it('hides while data is loading (trips or user undefined)', () => {
    expect(shouldShowGuideBanner(undefined, { guideBannerDismissed: false })).toBe(false);
    expect(shouldShowGuideBanner([], undefined)).toBe(false);
  });

  it('shows when user has zero trips and has not dismissed', () => {
    expect(shouldShowGuideBanner([], { guideBannerDismissed: false })).toBe(true);
    expect(shouldShowGuideBanner([], {})).toBe(true); // absent flag = not dismissed
  });

  it('hides once the user has any trips', () => {
    expect(shouldShowGuideBanner([{ _id: 't1' }], { guideBannerDismissed: false })).toBe(false);
  });

  it('hides when dismissed', () => {
    expect(shouldShowGuideBanner([], { guideBannerDismissed: true })).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- guide`
Expected: FAIL — "Cannot find module '../guide'".

- [ ] **Step 3: Write minimal implementation**

Create `src/lib/guide.ts`:

```ts
/** Pure gate for the home usage-guide banner. */
export function shouldShowGuideBanner(
  trips: readonly unknown[] | undefined,
  me: { guideBannerDismissed?: boolean } | null | undefined,
): boolean {
  if (trips === undefined || me == null) return false; // still loading
  if (me.guideBannerDismissed === true) return false;
  return trips.length === 0;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- guide`
Expected: PASS (4 passing).

- [ ] **Step 5: Commit**

```bash
git add src/lib/guide.ts src/lib/__tests__/guide.test.ts
git commit -m "feat: add shouldShowGuideBanner gate helper"
```

---

## Task 3: Extract shared blob primitives → `GuideScene.tsx`

Lift the reusable animated-blob primitives out of `onboarding.tsx` so the guide can reuse them without copy-paste. Onboarding visuals stay identical.

**Files:**
- Create: `src/components/ui/GuideScene.tsx`
- Modify: `src/app/onboarding.tsx` (remove inline defs, import them)

- [ ] **Step 1: Create the shared module**

Create `src/components/ui/GuideScene.tsx` (verbatim primitives currently in `onboarding.tsx`):

```tsx
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { AppText } from './Text';
import { fonts } from '@/theme/tokens';

export type Pos = { left?: number; right?: number; top?: number; bottom?: number };
export type BlobCfg = {
  size: number;
  c1: string;
  c2: string;
  organic?: boolean;
  pos?: Pos;
  dur: number;
  delay?: number;
  lift: number;
  scaleAmt?: number;
  opacity?: number;
};

export function BlobShape({
  size,
  c1,
  c2,
  organic,
  gid,
}: {
  size: number;
  c1: string;
  c2: string;
  organic?: boolean;
  gid: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id={gid} cx="38%" cy="32%" r="80%">
          <Stop offset="0" stopColor={c1} />
          <Stop offset="1" stopColor={c2} />
        </RadialGradient>
      </Defs>
      {organic ? (
        <Path
          d="M50 3 C72 3 95 17 96 41 C97 64 86 93 57 96 C33 99 7 85 5 58 C3 33 17 3 50 3 Z"
          fill={`url(#${gid})`}
        />
      ) : (
        <Circle cx="50" cy="50" r="49" fill={`url(#${gid})`} />
      )}
    </Svg>
  );
}

export function Blob({
  cfg,
  gid,
  reduceMotion,
  children,
}: {
  cfg: BlobCfg;
  gid: string;
  reduceMotion: boolean;
  children?: React.ReactNode;
}) {
  const v = useSharedValue(0);
  useEffect(() => {
    if (!reduceMotion) {
      v.value = withDelay(
        cfg.delay ?? 0,
        withRepeat(withTiming(1, { duration: cfg.dur, easing: Easing.inOut(Easing.ease) }), -1, true),
      );
    }
  }, [reduceMotion]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -cfg.lift * v.value }, { scale: 1 + (cfg.scaleAmt ?? 0) * v.value }],
  }));
  return (
    <Animated.View
      style={[
        cfg.pos ? { position: 'absolute', ...cfg.pos } : null,
        {
          width: cfg.size,
          height: cfg.size,
          opacity: cfg.opacity ?? 1,
          shadowColor: 'rgba(70,100,84,0.4)',
          shadowOffset: { width: 0, height: 16 },
          shadowOpacity: 0.5,
          shadowRadius: 18,
          elevation: 6,
        },
        style,
      ]}
    >
      <BlobShape size={cfg.size} c1={cfg.c1} c2={cfg.c2} organic={cfg.organic} gid={gid} />
      {children}
    </Animated.View>
  );
}

/** A blob with a centred glyph (e.g. a £ coin). */
export function CoinBlob({
  cfg,
  gid,
  reduceMotion,
  label,
}: {
  cfg: BlobCfg;
  gid: string;
  reduceMotion: boolean;
  label: string;
}) {
  return (
    <Blob cfg={cfg} gid={gid} reduceMotion={reduceMotion}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <AppText
          style={{
            color: '#FBF7F0',
            fontSize: cfg.size * 0.4,
            lineHeight: cfg.size * 0.4,
            fontFamily: fonts.display,
            includeFontPadding: false,
          }}
        >
          {label}
        </AppText>
      </View>
    </Blob>
  );
}
```

- [ ] **Step 2: Refactor `onboarding.tsx` to import them**

In `src/app/onboarding.tsx`:

1. Add import (near the other `@/components/ui` imports):

```tsx
import { Blob, BlobShape, CoinBlob, type BlobCfg, type Pos } from '@/components/ui/GuideScene';
```

2. Delete the now-duplicated local definitions: the `type Pos = …`, `type BlobCfg = { … }`, and the `function Blob(…)`, `function BlobShape(…)`, `function CoinBlob(…)` declarations. Leave everything else (`SCENES`, `SLIDES`, `Scene`, `LogScene`, `DonutBlob`, `SettleScene`, `Breathe`, the default export) untouched — they now consume the imported primitives.

3. Remove any imports in `onboarding.tsx` that become unused after deletion (e.g. if `Svg/Circle/Defs/Path/RadialGradient/Stop` are no longer referenced by remaining code — `DonutBlob`/`SettleScene` still use `BlobShape`, and reanimated is still used by `DonutBlob`/`Breathe`, so keep those; only drop truly unused ones). Let the linter guide this.

- [ ] **Step 3: Typecheck + lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors from `onboarding.tsx` or `GuideScene.tsx`.

- [ ] **Step 4: Commit**

```bash
git add src/components/ui/GuideScene.tsx src/app/onboarding.tsx
git commit -m "refactor: share blob primitives via GuideScene"
```

> Fallback (only if Step 2 becomes unexpectedly tangled): keep `onboarding.tsx` untouched and let `GuideScene.tsx` stand alone as the guide's primitives. Note the duplication in the commit message.

---

## Task 4: Guide walkthrough screen `/settings/guide`

**Files:**
- Create: `src/app/settings/guide.tsx`

- [ ] **Step 1: Create the screen**

Create `src/app/settings/guide.tsx`:

```tsx
import { useRef, useState } from 'react';
import { Dimensions, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Blob, CoinBlob, type BlobCfg } from '@/components/ui/GuideScene';
import { AppText } from '@/components/ui/Text';
import { useColors, useTheme } from '@/theme/ThemeProvider';

const { width } = Dimensions.get('window');
const STAGE_H = 280;

type Step = { title: string; body: string; scene: BlobCfg[] };

const STEPS: Step[] = [
  {
    title: 'Start or join a trip',
    body: 'Create a fresh trip, or paste an invite code to hop into a friend’s. Everything for the group lives in one place.',
    scene: [
      { size: 200, c1: '#9CC0A7', c2: '#5E8C72', organic: true, dur: 9000, lift: 14, scaleAmt: 0.03 },
      { size: 96, c1: '#F0D7BC', c2: '#D89F73', pos: { right: 24, top: 20 }, dur: 7000, delay: 600, lift: 12, scaleAmt: 0.03 },
    ],
  },
  {
    title: 'Invite your friends',
    body: 'Share the trip’s code so everyone can join. When they’re in, they show up on the trip — no accounts to chase.',
    scene: [
      { size: 60, c1: '#9ECBB0', c2: '#7FB496', pos: { left: 40, top: 44 }, dur: 6000, lift: 8 },
      { size: 52, c1: '#A9BBD6', c2: '#8FA6C7', pos: { right: 44, top: 60 }, dur: 7000, delay: 500, lift: 8 },
      { size: 46, c1: '#C7A6C1', c2: '#B58AAE', pos: { left: 80, bottom: 44 }, dur: 6500, delay: 900, lift: 8 },
      { size: 150, c1: '#F0D7BC', c2: '#D89F73', dur: 8000, lift: 14, scaleAmt: 0.03 },
    ],
  },
  {
    title: 'Pool the shared kitty',
    body: 'Everyone chips in up front. The treasurer holds the pool and Tide tracks every contribution as it lands.',
    scene: [
      { size: 170, c1: '#E9B488', c2: '#B0623C', organic: true, dur: 8500, lift: 14, scaleAmt: 0.03 },
      { size: 56, c1: '#9ECBB0', c2: '#5E8C72', pos: { left: 34, top: 30 }, dur: 6500, delay: 400, lift: 9 },
    ],
  },
  {
    title: 'Log expenses as you go',
    body: 'Add a cost, pick who’s in, and Tide splits it fairly in the background. No spreadsheets, no running totals in your head.',
    scene: [
      { size: 170, c1: '#A9BBD6', c2: '#8FA6C7', organic: true, dur: 8500, lift: 14, scaleAmt: 0.03 },
      { size: 50, c1: '#C7A6C1', c2: '#B58AAE', pos: { right: 34, top: 40 }, dur: 7000, delay: 500, lift: 8 },
    ],
  },
  {
    title: 'Cash out at the end',
    body: 'When the trip’s done, Tide returns what’s left of the kitty and clears any dues — so everyone leaves even. No awkward maths.',
    scene: [
      { size: 150, c1: '#7FB496', c2: '#46785C', dur: 8000, lift: 14, scaleAmt: 0.03 },
    ],
  },
];

// The £ coin lives on the kitty step (index 2); rendered separately as a CoinBlob.
export default function Guide() {
  const colors = useColors();
  const { reduceMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const ref = useRef<ScrollView>(null);

  const onScroll = (e: any) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index) setIndex(i);
  };

  const next = () => {
    if (index < STEPS.length - 1) {
      ref.current?.scrollTo({ x: (index + 1) * width, animated: true });
    } else {
      router.back();
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' }}>
        <BackButton />
        <AppText variant="body" weight={600} style={{ marginLeft: 4 }}>
          How to use Tide
        </AppText>
      </View>

      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {STEPS.map((s, i) => (
          <View key={i} style={{ width, paddingHorizontal: 28, justifyContent: 'center' }}>
            <View style={{ height: STAGE_H, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 24 }}>
              {s.scene.map((cfg, j) => (
                <Blob key={j} cfg={cfg} gid={`g${i}b${j}`} reduceMotion={reduceMotion} />
              ))}
              {i === 2 ? (
                <CoinBlob
                  cfg={{ size: 56, c1: '#9ECBB0', c2: '#5E8C72', pos: { left: 34, top: 30 }, dur: 6500, delay: 400, lift: 9 }}
                  gid="guide-pound"
                  reduceMotion={reduceMotion}
                  label="£"
                />
              ) : null}
            </View>
            <AppText variant="titleLg" center style={{ marginBottom: 14 }}>
              {s.title}
            </AppText>
            <AppText variant="body" tone="muted" center>
              {s.body}
            </AppText>
          </View>
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 20, gap: 22 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
          {STEPS.map((_, i) => (
            <View
              key={i}
              style={{
                width: i === index ? 26 : 8,
                height: 8,
                borderRadius: 999,
                backgroundColor: i === index ? colors.sage : colors.dim,
              }}
            />
          ))}
        </View>
        <Button title={index === STEPS.length - 1 ? 'Done' : 'Continue'} onPress={next} />
      </View>
    </View>
  );
}
```

> Note: the kitty step (index 2) defines a green satellite in `scene` AND overlays a `£` `CoinBlob`; that's intentional (coin needs a glyph the plain `Blob` can't render). If the doubled green blob looks busy during manual review, drop the `{ size: 56, … }` entry from step 2's `scene` array — the `CoinBlob` replaces it.

- [ ] **Step 2: Typecheck + lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors in `guide.tsx`.

- [ ] **Step 3: Commit**

```bash
git add src/app/settings/guide.tsx
git commit -m "feat: add How-to-use-Tide walkthrough screen"
```

---

## Task 5: Profile row → guide

**Files:**
- Modify: `src/app/(tabs)/profile.tsx:114-120`

- [ ] **Step 1: Add the row**

In `profile.tsx`, the last settings `Card` currently holds the Notifications row then `<Row title="Help & about" chevron onPress={() => {}} />`. Insert a new row directly above "Help & about":

```tsx
        <Row
          title="How to use Tide"
          chevron
          onPress={() => router.push('/settings/guide')}
        />
        <Row title="Help & about" chevron onPress={() => {}} />
```

(`router` is already imported in this file.)

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/app/(tabs)/profile.tsx
git commit -m "feat: link to usage guide from profile"
```

---

## Task 6: `GuideBanner` component

**Files:**
- Create: `src/components/ui/GuideBanner.tsx`

- [ ] **Step 1: Create the component**

Create `src/components/ui/GuideBanner.tsx`:

```tsx
import { Pressable, View } from 'react-native';
import { ChevronRight, X } from 'lucide-react-native';

import { Card } from './Card';
import { BlobShape } from './GuideScene';
import { AppText } from './Text';
import { useColors } from '@/theme/ThemeProvider';

export function GuideBanner({ onOpen, onDismiss }: { onOpen: () => void; onDismiss: () => void }) {
  const colors = useColors();
  return (
    <Card
      onPress={onOpen}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18, padding: 16 }}
    >
      <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <BlobShape size={40} c1="#9CC0A7" c2="#5E8C72" organic gid="banner-blob" />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="body" weight={600}>
          New to Tide?
        </AppText>
        <AppText variant="bodySm" tone="muted">
          See how it works
        </AppText>
      </View>
      <ChevronRight size={18} color={colors.dim} />
      <Pressable
        onPress={onDismiss}
        hitSlop={12}
        style={({ pressed }) => ({ padding: 4, opacity: pressed ? 0.5 : 1 })}
      >
        <X size={18} color={colors.muted} />
      </Pressable>
    </Card>
  );
}
```

- [ ] **Step 2: Typecheck + lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors. (If `variant="bodySm"` isn't a valid `AppText` variant, use `variant="meta"` — verify against `src/components/ui/Text.tsx`; `profile.tsx` already uses `bodySm`, so it is valid.)

- [ ] **Step 3: Commit**

```bash
git add src/components/ui/GuideBanner.tsx
git commit -m "feat: add dismissable guide banner component"
```

---

## Task 7: Wire banner into home

**Files:**
- Modify: `src/app/(tabs)/index.tsx`

- [ ] **Step 1: Add imports + mutation + gate**

In `src/app/(tabs)/index.tsx`:

1. Add to the convex import: `import { useMutation, useQuery } from 'convex/react';`
2. Add component imports:

```tsx
import { GuideBanner } from '@/components/ui/GuideBanner';
import { shouldShowGuideBanner } from '@/lib/guide';
```

3. Inside `Home()`, after the existing `me = useQuery(...)` line, add:

```tsx
  const dismissGuideBanner = useMutation(api.users.dismissGuideBanner);
  const showBanner = shouldShowGuideBanner(trips, me);
```

- [ ] **Step 2: Render the banner under the greeting**

Directly after the greeting `<View>…</View>` block (the one containing `greeting()` + `firstName` + `Avatar`, closes around line 63) and BEFORE the `{loading ? … }` switch, insert:

```tsx
      {showBanner ? (
        <GuideBanner
          onOpen={() => router.push('/settings/guide')}
          onDismiss={() => {
            void dismissGuideBanner({});
          }}
        />
      ) : null}
```

Because the gate requires `trips.length === 0`, the banner only appears in the empty-state case; `void` fire-and-forget is fine since Convex reactivity re-renders `me` and the gate flips it off.

- [ ] **Step 3: Typecheck + lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/app/(tabs)/index.tsx
git commit -m "feat: show dismissable guide banner on home for new users"
```

---

## Task 8: Manual verification (run skill)

**Files:** none

- [ ] **Step 1: Run the app**

Use the `run` skill (or `npm run ios` / `npm run web`). Ensure `npx convex dev` is running so the new mutation/field deploy.

- [ ] **Step 2: Verify guide screen**

Profile ("Settings") → tap **How to use Tide** → screen opens with 5 steps. Swipe through: titles/bodies correct (Start · Invite · Pool · Log · Cash out), progress dots track, `Continue` advances, `Done` on step 5 returns. Back arrow works.

- [ ] **Step 3: Verify banner (new user)**

With an account that has **0 trips**: home shows "New to Tide? / See how it works" banner under the greeting. Tap body → opens guide. Return, tap **✕** → banner disappears. Kill + relaunch app → banner stays gone (flag persisted in Convex).

- [ ] **Step 4: Verify banner hidden with trips**

With an account that has ≥1 trip: no banner on home. Profile guide row still present.

- [ ] **Step 5: Verify reduce motion**

Profile → toggle **Reduce motion** on → open guide → scenes render static (no drift). 

- [ ] **Step 6: Run the full test + lint suite**

Run: `npm test && npm run lint && npx tsc --noEmit`
Expected: all pass.

---

## Self-Review

**Spec coverage:**
- Convex persist → Task 1. ✅
- Gate helper → Task 2. ✅
- Shared scene module + onboarding refactor → Task 3. ✅
- Guide screen `/settings/guide`, 5 steps, reduceMotion → Task 4. ✅
- Profile row → Task 5. ✅
- GuideBanner component → Task 6. ✅
- Home wiring, placement under greeting, gate, dismiss → Task 7. ✅
- Testing (unit gate + manual) → Tasks 2 & 8. ✅

**Type consistency:** `shouldShowGuideBanner(trips, me)` signature matches its call in Task 7. `Blob`/`BlobShape`/`CoinBlob`/`BlobCfg` exported in Task 3, consumed in Tasks 4 & 6. `dismissGuideBanner` defined Task 1, called Task 7. `guideBannerDismissed` field name identical across schema, mutation, helper, gate.

**Placeholders:** none — all steps carry full code/commands.
