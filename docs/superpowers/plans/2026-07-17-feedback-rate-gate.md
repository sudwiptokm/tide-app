# In-app Feedback + Rate-Gate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After a user's first trip close-out, show a one-time bottom-sheet prompt that routes happy users to the native App Store review and captures unhappy feedback to Convex.

**Architecture:** A pure predicate (`shouldShowFeedbackPrompt`) decides visibility from the trip status + a per-user `feedbackPromptSeen` flag. The recap screen mounts a `FeedbackSheet` (RN `Modal`) gated by that predicate. Submitting writes a `feedback` Convex row and flips the flag in one mutation; dismissing flips the flag via a separate mutation. Happy sentiment additionally calls `expo-store-review`.

**Tech Stack:** Expo SDK 56 · React Native · Convex · TypeScript · Jest (jest-expo) · expo-store-review · expo-constants

**Spec:** `docs/superpowers/specs/2026-07-17-feedback-rate-gate-design.md`

---

## File Structure

- `convex/schema.ts` — MODIFY: add `feedback` table + `feedbackPromptSeen` field on `users`.
- `convex/feedback.ts` — CREATE: `submit` mutation.
- `convex/users.ts` — MODIFY: add `markFeedbackSeen` mutation.
- `src/lib/feedback.ts` — CREATE: pure `shouldShowFeedbackPrompt` predicate.
- `src/lib/__tests__/feedback.test.ts` — CREATE: predicate tests.
- `src/components/FeedbackSheet.tsx` — CREATE: the prompt UI.
- `src/app/trip/[id]/recap.tsx` — MODIFY: mount + trigger the sheet.
- `package.json` — MODIFY: add `expo-store-review` (via `npx expo install`).

---

## Task 1: Schema — feedback table + user flag

**Files:**
- Modify: `convex/schema.ts`

- [ ] **Step 1: Add `feedbackPromptSeen` to the `users` table**

In `convex/schema.ts`, inside the `users: defineTable({ ... })` object, add the field right after `guideBannerDismissed: v.optional(v.boolean()),`:

```ts
    guideBannerDismissed: v.optional(v.boolean()),
    feedbackPromptSeen: v.optional(v.boolean()),
```

- [ ] **Step 2: Add the `feedback` table**

In `convex/schema.ts`, add a new table inside `defineSchema({ ... })` (place it after the `activity` table definition, before the closing `})`):

```ts
  // One row per submitted feedback prompt. sentiment always set; message only
  // on the unhappy branch. Read in the Convex dashboard — no in-app viewer.
  feedback: defineTable({
    userId: v.id('users'),
    tripId: v.optional(v.id('trips')),
    sentiment: v.union(v.literal('happy'), v.literal('unhappy')),
    message: v.optional(v.string()),
    appVersion: v.optional(v.string()),
  }).index('by_user', ['userId']),
```

- [ ] **Step 3: Regenerate Convex types**

Run: `npx convex codegen`
Expected: exits 0; `convex/_generated/dataModel.d.ts` now includes `feedback`. No error output.

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit`
Expected: PASS (no errors).

- [ ] **Step 5: Commit**

```bash
git add convex/schema.ts convex/_generated
git commit -m "feat(convex): feedback table + feedbackPromptSeen flag"
```

---

## Task 2: Pure predicate `shouldShowFeedbackPrompt` (TDD)

The recap screen has async queries; the closed-trip idiom in this codebase is `trip.status ?? (trip.settled ? 'closed' : 'open')` (see `convex/contributions.ts`). Extract the show/hide decision to a pure function so it is testable without React or Convex.

**Files:**
- Create: `src/lib/feedback.ts`
- Test: `src/lib/__tests__/feedback.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/__tests__/feedback.test.ts`:

```ts
import { shouldShowFeedbackPrompt } from '../feedback';

describe('shouldShowFeedbackPrompt', () => {
  const base = { tripStatus: 'closed' as const, settled: true, feedbackPromptSeen: false, loaded: true };

  it('shows on a loaded, closed trip the user has not seen', () => {
    expect(shouldShowFeedbackPrompt(base)).toBe(true);
  });

  it('hides while queries are still loading', () => {
    expect(shouldShowFeedbackPrompt({ ...base, loaded: false })).toBe(false);
  });

  it('hides when the trip is still open', () => {
    expect(shouldShowFeedbackPrompt({ ...base, tripStatus: 'open', settled: false })).toBe(false);
  });

  it('hides when the user has already seen the prompt', () => {
    expect(shouldShowFeedbackPrompt({ ...base, feedbackPromptSeen: true })).toBe(false);
  });

  it('falls back to settled flag when status is undefined', () => {
    expect(shouldShowFeedbackPrompt({ ...base, tripStatus: undefined, settled: true })).toBe(true);
    expect(shouldShowFeedbackPrompt({ ...base, tripStatus: undefined, settled: false })).toBe(false);
  });

  it('treats undefined feedbackPromptSeen as not-yet-seen', () => {
    expect(shouldShowFeedbackPrompt({ ...base, feedbackPromptSeen: undefined })).toBe(true);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx jest src/lib/__tests__/feedback.test.ts`
Expected: FAIL — "Cannot find module '../feedback'".

- [ ] **Step 3: Write the minimal implementation**

Create `src/lib/feedback.ts`:

```ts
/**
 * Decide whether the one-time post-close-out feedback prompt should show.
 * Mirrors the codebase's closed-trip idiom: status wins, settled is the fallback.
 */
export function shouldShowFeedbackPrompt(args: {
  tripStatus?: 'open' | 'closed';
  settled?: boolean;
  feedbackPromptSeen?: boolean;
  loaded: boolean;
}): boolean {
  if (!args.loaded) return false;
  const status = args.tripStatus ?? (args.settled ? 'closed' : 'open');
  if (status !== 'closed') return false;
  if (args.feedbackPromptSeen === true) return false;
  return true;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx jest src/lib/__tests__/feedback.test.ts`
Expected: PASS — 6 passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/feedback.ts src/lib/__tests__/feedback.test.ts
git commit -m "feat: shouldShowFeedbackPrompt predicate + tests"
```

---

## Task 3: Convex mutations — submit + markFeedbackSeen

**Files:**
- Create: `convex/feedback.ts`
- Modify: `convex/users.ts` (add mutation after `dismissGuideBanner`, around line 170)

- [ ] **Step 1: Create the `submit` mutation**

Create `convex/feedback.ts`:

```ts
import { v } from 'convex/values';
import { mutation } from './_generated/server';
import { requireUser } from './users';

/**
 * Record a feedback prompt response and mark the prompt as seen so it never
 * fires again for this user. Insert + flag happen in one mutation.
 */
export const submit = mutation({
  args: {
    sentiment: v.union(v.literal('happy'), v.literal('unhappy')),
    message: v.optional(v.string()),
    tripId: v.optional(v.id('trips')),
    appVersion: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await ctx.db.insert('feedback', {
      userId: user._id,
      tripId: args.tripId,
      sentiment: args.sentiment,
      message: args.message,
      appVersion: args.appVersion,
    });
    await ctx.db.patch(user._id, { feedbackPromptSeen: true });
  },
});
```

- [ ] **Step 2: Add `markFeedbackSeen` to `convex/users.ts`**

In `convex/users.ts`, immediately after the `dismissGuideBanner` mutation (ends at line 170), add:

```ts
/** Mark the feedback prompt as seen without submitting (dismiss path). */
export const markFeedbackSeen = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    await ctx.db.patch(user._id, { feedbackPromptSeen: true });
  },
});
```

- [ ] **Step 3: Regenerate Convex types + typecheck**

Run: `npx convex codegen && npx tsc --noEmit`
Expected: PASS. `api.feedback.submit` and `api.users.markFeedbackSeen` now exist in `convex/_generated/api.d.ts`.

- [ ] **Step 4: Commit**

```bash
git add convex/feedback.ts convex/users.ts convex/_generated
git commit -m "feat(convex): feedback.submit + users.markFeedbackSeen mutations"
```

---

## Task 4: Add expo-store-review dependency

**Files:**
- Modify: `package.json`, `package-lock.json`

- [ ] **Step 1: Install the module**

Run: `npx expo install expo-store-review`
Expected: adds `expo-store-review` to `package.json` dependencies at an SDK-56-compatible version; no peer-dep errors.

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add expo-store-review"
```

---

## Task 5: FeedbackSheet component

A bottom-sheet `Modal` with two states: `choose` (happy/unhappy buttons) and `text` (unhappy message box). Happy submits immediately then requests a native store review. Backdrop/close with no choice calls `markFeedbackSeen`.

**Files:**
- Create: `src/components/FeedbackSheet.tsx`

- [ ] **Step 1: Create the component**

Create `src/components/FeedbackSheet.tsx`:

```tsx
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import Constants from 'expo-constants';
import * as StoreReview from 'expo-store-review';
import { useMutation } from 'convex/react';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { useColors } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

type Props = {
  visible: boolean;
  tripId?: Id<'trips'>;
  onClose: () => void;
};

const APP_VERSION = Constants.expoConfig?.version;

export function FeedbackSheet({ visible, tripId, onClose }: Props) {
  const colors = useColors();
  const submit = useMutation(api.feedback.submit);
  const markSeen = useMutation(api.users.markFeedbackSeen);

  const [stage, setStage] = useState<'choose' | 'text' | 'done'>('choose');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setStage('choose');
    setMessage('');
    setBusy(false);
    setError(null);
  };

  // Dismiss without answering — still flag so we never re-ask.
  const dismiss = () => {
    if (stage === 'choose') markSeen().catch(() => {});
    reset();
    onClose();
  };

  const onHappy = async () => {
    setBusy(true);
    setError(null);
    try {
      await submit({ sentiment: 'happy', tripId, appVersion: APP_VERSION });
      if (await StoreReview.isAvailableAsync()) {
        await StoreReview.requestReview();
      }
      reset();
      onClose();
    } catch {
      setBusy(false);
      setError('Could not send — try again.');
    }
  };

  const onSendUnhappy = async () => {
    setBusy(true);
    setError(null);
    try {
      await submit({
        sentiment: 'unhappy',
        message: message.trim() || undefined,
        tripId,
        appVersion: APP_VERSION,
      });
      setBusy(false);
      setStage('done');
    } catch {
      setBusy(false);
      setError('Could not send — try again.');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={dismiss}>
      <Pressable
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' }}
        onPress={dismiss}
      >
        {/* Stop propagation so taps inside the sheet don't dismiss it. */}
        <Pressable
          onPress={() => {}}
          style={{
            backgroundColor: colors.bg,
            borderTopLeftRadius: radius.card,
            borderTopRightRadius: radius.card,
            padding: 24,
            paddingBottom: 36,
            gap: 16,
          }}
        >
          {stage === 'choose' && (
            <>
              <AppText variant="titleLg" center>
                How was settling up on Tide?
              </AppText>
              <View style={{ gap: 12 }}>
                <Button title="🙂  Good" variant="sage" onPress={onHappy} loading={busy} />
                <Button
                  title="🙁  Not great"
                  variant="secondary"
                  onPress={() => setStage('text')}
                  disabled={busy}
                />
              </View>
            </>
          )}

          {stage === 'text' && (
            <>
              <AppText variant="titleLg" center>
                What would you change?
              </AppText>
              <Input
                placeholder="Tell us what felt off…"
                multiline
                value={message}
                onChangeText={setMessage}
                style={{ minHeight: 96, textAlignVertical: 'top' }}
              />
              <Button title="Send" onPress={onSendUnhappy} loading={busy} />
            </>
          )}

          {stage === 'done' && (
            <>
              <AppText variant="titleLg" center>
                Thanks — we read every one.
              </AppText>
              <Button
                title="Close"
                variant="secondary"
                onPress={() => {
                  reset();
                  onClose();
                }}
              />
            </>
          )}

          {error ? (
            <AppText variant="meta" center style={{ color: colors.terracotta }}>
              {error}
            </AppText>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: PASS. (`colors.bg`, `colors.card`, `colors.terracotta`, `radius.card` are all confirmed present in `src/theme/tokens.ts`.)

- [ ] **Step 3: Commit**

```bash
git add src/components/FeedbackSheet.tsx
git commit -m "feat: FeedbackSheet prompt component"
```

---

## Task 6: Wire the sheet into the recap screen

**Files:**
- Modify: `src/app/trip/[id]/recap.tsx`

- [ ] **Step 1: Add imports**

In `src/app/trip/[id]/recap.tsx`, add to the top import block:

```tsx
import { useEffect, useState } from 'react';
import { FeedbackSheet } from '@/components/FeedbackSheet';
import { shouldShowFeedbackPrompt } from '@/lib/feedback';
```

(Keep existing imports. `useQuery`, `api`, `Id` are already imported.)

- [ ] **Step 2: Query the current user + add latch state**

Inside `export default function Recap()`, after the existing `const expenses = useQuery(...)` line (recap.tsx:28), add:

```tsx
  const user = useQuery(api.users.current);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  useEffect(() => {
    if (data === undefined || user === undefined) return;
    const show = shouldShowFeedbackPrompt({
      tripStatus: data.trip.status,
      settled: data.trip.settled,
      feedbackPromptSeen: user?.feedbackPromptSeen,
      loaded: true,
    });
    // Latch open once; ignore later reactive flag flips within this mount.
    if (show) setFeedbackOpen(true);
  }, [data, user]);
```

Note: this `useEffect` sits above the early `if (data === undefined ...) return;` guard — hooks must run unconditionally, so keep it before that return.

- [ ] **Step 3: Render the sheet**

In the returned JSX, just before the final `</Screen>` closing tag (after the `Share recap` `Button` at recap.tsx:164), add:

```tsx
      <FeedbackSheet
        visible={feedbackOpen}
        tripId={tripId}
        onClose={() => setFeedbackOpen(false)}
      />
```

- [ ] **Step 4: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: PASS. If lint flags the `useEffect` deps, the array `[data, user]` is correct — both are the query results the effect reads.

- [ ] **Step 5: Full test run**

Run: `npx jest`
Expected: PASS — existing suites + the new `feedback.test.ts` all green.

- [ ] **Step 6: Commit**

```bash
git add src/app/trip/[id]/recap.tsx
git commit -m "feat: trigger feedback prompt on first close-out recap"
```

---

## Task 7: Manual verification

No automated harness exists for Convex mutations or RN components in this repo, so verify the loop by hand.

- [ ] **Step 1: Run the app + open a closed trip**

Run: `npx convex dev` (one terminal) and `npm run ios` (another). Close a trip, then open its recap.
Expected: bottom sheet slides up asking "How was settling up on Tide?".

- [ ] **Step 2: Happy path**

Tap "🙂 Good".
Expected: sheet closes; native review prompt appears on a real device (silently skipped on simulator). In the Convex dashboard, `feedback` has a `happy` row and the user's `feedbackPromptSeen` is `true`.

- [ ] **Step 3: Once-only**

Re-open the same recap; close and reopen a different trip.
Expected: no sheet either time.

- [ ] **Step 4: Unhappy path (fresh user or reset flag)**

Reset `feedbackPromptSeen` to `false` on a test user in the Convex dashboard, reopen a closed recap, tap "🙁 Not great", type a message, tap "Send".
Expected: "Thanks — we read every one."; Convex has an `unhappy` row with the message; flag is `true`.

- [ ] **Step 5: Dismiss path**

Reset the flag again, reopen recap, swipe the sheet down / tap the backdrop without choosing.
Expected: sheet closes; no new `feedback` row; `feedbackPromptSeen` is `true` (no re-ask).

---

## Self-Review Notes

- **Spec coverage:** feedback table + flag (T1), submit + markFeedbackSeen (T3), predicate/trigger (T2, T6), sentiment fork + store review + text box (T5), expo-store-review dep (T4), error handling keeps sheet open (T5), manual test matrix (T7). Out-of-scope items (manual settings row, stars, chatbot, viewer) intentionally absent.
- **Type consistency:** `submit` args `{ sentiment, message?, tripId?, appVersion? }` match the `useMutation` call in FeedbackSheet; predicate arg names (`tripStatus`, `settled`, `feedbackPromptSeen`, `loaded`) match both the test and the recap `useEffect` call site.
- **Theme tokens verified:** `colors.bg`, `colors.card`, `colors.terracotta`, `radius.card` all present in `src/theme/tokens.ts`.
