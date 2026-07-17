# Push Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Send Expo push notifications to the other trip members when someone logs an expense, tops up the kitty, closes the trip, or joins.

**Architecture:** Client registers a push token (stored on the user row). Event mutations schedule a fire-and-forget internal Convex action that looks up the other members' tokens and POSTs to the Expo Push API. Mutations never do network I/O directly.

**Tech Stack:** Convex (scheduler + internal action/query) · Expo SDK 56 (`expo-notifications`, `expo-device`, `expo-constants`) · React Native · Jest

**Spec:** `docs/superpowers/specs/2026-07-17-push-notifications-design.md`

**Note for the implementer:** Per `AGENTS.md`, before writing any `expo-notifications` code read the SDK 56 docs at https://docs.expo.dev/versions/v56.0.0/ . The API used here: `Notifications.getPermissionsAsync()`, `Notifications.requestPermissionsAsync()`, `Notifications.getExpoPushTokenAsync({ projectId })` → `{ data }`.

---

## File Structure

- `convex/schema.ts` — MODIFY: `users.pushToken`.
- `convex/users.ts` — MODIFY: `setPushToken`, `clearPushToken`.
- `convex/lib/pushMessages.ts` — CREATE: pure `buildExpoPushMessages`.
- `src/lib/__tests__/pushMessages.test.ts` — CREATE: test (imports the convex pure file).
- `convex/push.ts` — CREATE: `recipientTokens` internal query + `notifyTrip` internal action.
- `convex/expenses.ts`, `convex/contributions.ts`, `convex/payouts.ts`, `convex/trips.ts` — MODIFY: schedule `notifyTrip`.
- `src/lib/push.ts` — CREATE: `getPushToken` + `useRegisterForPush`.
- `src/app/trip/create.tsx`, `src/app/trip/join.tsx` — MODIFY: register on success.
- `src/app/settings/notifications.tsx` — MODIFY: push toggle.
- `package.json` — MODIFY: `expo-notifications`.

---

## Task 1: Schema + token mutations

**Files:**
- Modify: `convex/schema.ts`, `convex/users.ts`

- [ ] **Step 1: Add the `pushToken` field**

In `convex/schema.ts`, inside `users: defineTable({ ... })`, after `feedbackPromptSeen: v.optional(v.boolean()),` add:

```ts
    feedbackPromptSeen: v.optional(v.boolean()),
    pushToken: v.optional(v.string()),
```

- [ ] **Step 2: Add the token mutations**

In `convex/users.ts`, after the `markFeedbackSeen` mutation, add:

```ts
/** Store the caller's Expo push token (single device — overwrites). */
export const setPushToken = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await ctx.db.patch(user._id, { pushToken: args.token });
  },
});

/** Turn push off for the caller by clearing the stored token. */
export const clearPushToken = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    await ctx.db.patch(user._id, { pushToken: undefined });
  },
});
```

(`mutation`, `v`, `requireUser` are already imported in `convex/users.ts`.)

- [ ] **Step 3: Regenerate types + typecheck**

Run: `npx convex codegen && npx tsc --noEmit`
Expected: PASS. Do NOT start `npx convex dev` (long-running). If codegen fails on auth/network, still ensure tsc passes and note it.

- [ ] **Step 4: Commit**

```bash
git add convex/schema.ts convex/users.ts convex/_generated
git commit -m "feat(convex): users.pushToken + set/clear mutations"
```

---

## Task 2: Pure `buildExpoPushMessages` (TDD)

**Files:**
- Create: `convex/lib/pushMessages.ts`
- Test: `src/lib/__tests__/pushMessages.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/__tests__/pushMessages.test.ts`:

```ts
import { buildExpoPushMessages } from '../../../convex/lib/pushMessages';

describe('buildExpoPushMessages', () => {
  it('builds one message per token with title, body, and default sound', () => {
    const msgs = buildExpoPushMessages(['ExponentPushToken[a]', 'ExponentPushToken[b]'], 'Trip', 'Sam added £40 · Dinner');
    expect(msgs).toEqual([
      { to: 'ExponentPushToken[a]', title: 'Trip', body: 'Sam added £40 · Dinner', sound: 'default' },
      { to: 'ExponentPushToken[b]', title: 'Trip', body: 'Sam added £40 · Dinner', sound: 'default' },
    ]);
  });

  it('returns an empty array for no tokens', () => {
    expect(buildExpoPushMessages([], 'Trip', 'body')).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx jest src/lib/__tests__/pushMessages.test.ts`
Expected: FAIL — "Cannot find module '../../../convex/lib/pushMessages'".

- [ ] **Step 3: Write the minimal implementation**

Create `convex/lib/pushMessages.ts` (plain TS — no Convex imports, so jest can import it):

```ts
export type ExpoPushMessage = { to: string; title: string; body: string; sound: 'default' };

/** One Expo push message per token, all sharing the same title/body. */
export function buildExpoPushMessages(tokens: string[], title: string, body: string): ExpoPushMessage[] {
  return tokens.map((to) => ({ to, title, body, sound: 'default' }));
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx jest src/lib/__tests__/pushMessages.test.ts`
Expected: PASS — 2 passing.

- [ ] **Step 5: Commit**

```bash
git add convex/lib/pushMessages.ts src/lib/__tests__/pushMessages.test.ts
git commit -m "feat: buildExpoPushMessages pure builder + tests"
```

---

## Task 3: `convex/push.ts` — recipient query + send action

**Files:**
- Create: `convex/push.ts`

- [ ] **Step 1: Create the file**

Create `convex/push.ts`:

```ts
import { v } from 'convex/values';
import { internalAction, internalQuery } from './_generated/server';
import { internal } from './_generated/api';
import { buildExpoPushMessages } from './lib/pushMessages';

/** Push tokens of every member of the trip except the actor. */
export const recipientTokens = internalQuery({
  args: { tripId: v.id('trips'), exceptUserId: v.id('users') },
  handler: async (ctx, args): Promise<string[]> => {
    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_trip', (q) => q.eq('tripId', args.tripId))
      .collect();
    const tokens: string[] = [];
    for (const m of memberships) {
      if (m.userId === args.exceptUserId) continue;
      const user = await ctx.db.get(m.userId);
      if (user?.pushToken) tokens.push(user.pushToken);
    }
    return tokens;
  },
});

/** Fire-and-forget: send an Expo push to a trip's other members. Never throws. */
export const notifyTrip = internalAction({
  args: {
    tripId: v.id('trips'),
    actorId: v.id('users'),
    title: v.string(),
    body: v.string(),
  },
  handler: async (ctx, args) => {
    const tokens = await ctx.runQuery(internal.push.recipientTokens, {
      tripId: args.tripId,
      exceptUserId: args.actorId,
    });
    if (tokens.length === 0) return;

    const messages = buildExpoPushMessages(tokens, args.title, args.body);
    try {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(messages),
      });
    } catch {
      // Expired/invalid tokens or a transient network error must never break
      // the scheduler run — the originating mutation has already committed.
    }
  },
});
```

- [ ] **Step 2: Regenerate types + typecheck**

Run: `npx convex codegen && npx tsc --noEmit`
Expected: PASS. `internal.push.recipientTokens` and `internal.push.notifyTrip` now exist.

- [ ] **Step 3: Commit**

```bash
git add convex/push.ts convex/_generated
git commit -m "feat(convex): push recipientTokens query + notifyTrip action"
```

---

## Task 4: Schedule `notifyTrip` from the four event mutations

Each edit adds one scheduler call right after the mutation's existing `activity` insert. All four
files need `import { internal } from './_generated/api';` added if not already present.

**Files:**
- Modify: `convex/expenses.ts`, `convex/contributions.ts`, `convex/payouts.ts`, `convex/trips.ts`

- [ ] **Step 1: Expense — `convex/expenses.ts` `add`**

Add the import at the top (after the other `./_generated` / local imports):

```ts
import { internal } from './_generated/api';
```

In the `add` handler, the block currently ends:

```ts
    await ctx.db.insert('activity', {
      tripId: args.tripId,
      actor: user._id,
      kind: 'expense',
      text: `logged ${args.title}`,
    });
    return id;
```

Insert the schedule call between the activity insert and `return id`:

```ts
    await ctx.db.insert('activity', {
      tripId: args.tripId,
      actor: user._id,
      kind: 'expense',
      text: `logged ${args.title}`,
    });
    await ctx.scheduler.runAfter(0, internal.push.notifyTrip, {
      tripId: args.tripId,
      actorId: user._id,
      title: trip.name,
      body: `${user.displayName} added ${trip.currency}${money2(args.amount).toFixed(2)} · ${args.title}`,
    });
    return id;
```

(`trip` and `user` are already in scope in `add`; `trip.name`/`trip.currency` exist on the doc.)

- [ ] **Step 2: Contribution — `convex/contributions.ts` `add`**

Add `import { internal } from './_generated/api';` at the top. After the activity insert
(`kind: 'contrib'`) and before `return id`, insert:

```ts
    await ctx.scheduler.runAfter(0, internal.push.notifyTrip, {
      tripId: args.tripId,
      actorId: actor._id,
      title: trip?.name ?? 'Your trip',
      body: `${actor.displayName} topped up the kitty · ${trip?.currency ?? ''}${round2(args.amount).toFixed(2)}`,
    });
```

(This file's variable for the caller is `actor`; `trip` is loaded above and may be optional-typed —
the `trip?.` access keeps it type-safe.)

- [ ] **Step 3: Trip close — `convex/payouts.ts` `closeTrip`**

Add `import { internal } from './_generated/api';` at the top (if not already present). In
`closeTrip`, after the `kind: 'settle'` activity insert (`text: closed the trip · …`) and before
`return { payouts: …, dues: … }`, insert:

```ts
    await ctx.scheduler.runAfter(0, internal.push.notifyTrip, {
      tripId: args.tripId,
      actorId: user._id,
      title: trip.name,
      body: 'Trip closed — time to settle up',
    });
```

(`trip` and `user` are in scope in `closeTrip`. If `trip` is optional-typed there, use
`trip?.name ?? 'Your trip'`.)

- [ ] **Step 4: Member joined — `convex/trips.ts` `join`**

Add `import { internal } from './_generated/api';` at the top (if not already present). In `join`,
after the `kind: 'join'` activity insert and before `return trip._id`, insert:

```ts
    await ctx.scheduler.runAfter(0, internal.push.notifyTrip, {
      tripId: trip._id,
      actorId: user._id,
      title: trip.name,
      body: `${user.displayName} joined ${trip.name}`,
    });
```

(`trip` is non-null here — `join` throws earlier if the invite code doesn't resolve. `user` is the
joiner.)

- [ ] **Step 5: Regenerate + typecheck + tests**

Run: `npx convex codegen && npx tsc --noEmit && npx jest`
Expected: PASS. If any `trip` access errors on nullability, add `?.` with the fallback shown above.

- [ ] **Step 6: Commit**

```bash
git add convex/expenses.ts convex/contributions.ts convex/payouts.ts convex/trips.ts convex/_generated
git commit -m "feat(convex): schedule push on expense/contrib/close/join"
```

---

## Task 5: Install `expo-notifications` + client push helper

**Files:**
- Modify: `package.json`
- Create: `src/lib/push.ts`

- [ ] **Step 1: Install the module**

Run: `npx expo install expo-notifications`
Expected: adds `expo-notifications` at an SDK-56-compatible version (may also add a plugin entry to
`app.json` — that's fine).

- [ ] **Step 2: Create the client helper**

Create `src/lib/push.ts`:

```ts
import { useCallback } from 'react';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { useMutation } from 'convex/react';

import { api } from '@/lib/api';

/**
 * Ask for permission (if needed) and return the Expo push token, or null when
 * unavailable (simulator, permission denied, missing projectId). Never throws.
 */
export async function getPushToken(): Promise<string | null> {
  try {
    if (!Device.isDevice) return null;
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== 'granted') return null;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    if (!projectId) return null;
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return token.data;
  } catch {
    return null;
  }
}

/** Register this device for push and store the token on the user row. */
export function useRegisterForPush() {
  const setPushToken = useMutation(api.users.setPushToken);
  return useCallback(async () => {
    const token = await getPushToken();
    if (token) {
      try {
        await setPushToken({ token });
      } catch {
        // Non-fatal — never block navigation on token storage.
      }
    }
  }, [setPushToken]);
}
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json src/lib/push.ts app.json
git commit -m "feat: expo-notifications + client push registration helper"
```

---

## Task 6: Register on first trip create / join

**Files:**
- Modify: `src/app/trip/create.tsx`, `src/app/trip/join.tsx`

- [ ] **Step 1: `create.tsx` — register after create succeeds**

Add the import:

```tsx
import { useRegisterForPush } from '@/lib/push';
```

Inside the component, near the other hooks:

```tsx
  const registerForPush = useRegisterForPush();
```

In the create success handler, immediately before `router.replace(\`/trip/${id}\`)`, add:

```tsx
      void registerForPush();
      router.replace(`/trip/${id}`);
```

(`void` — fire-and-forget; don't await, don't block navigation.)

- [ ] **Step 2: `join.tsx` — register after join succeeds**

Add the same import and hook:

```tsx
import { useRegisterForPush } from '@/lib/push';
```
```tsx
  const registerForPush = useRegisterForPush();
```

In the join success handler, immediately before `router.replace(\`/trip/${tripId}\`)`, add:

```tsx
      void registerForPush();
      router.replace(`/trip/${tripId}`);
```

- [ ] **Step 3: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: tsc PASS; no new lint errors from these files.

- [ ] **Step 4: Commit**

```bash
git add src/app/trip/create.tsx src/app/trip/join.tsx
git commit -m "feat: register for push on first trip create/join"
```

---

## Task 7: Settings push toggle

**Files:**
- Modify: `src/app/settings/notifications.tsx`

Context: `notifications.tsx` currently renders the derived `api.notifications.feed`. Read the file
first to place the toggle above the feed list, matching the screen's existing layout (it uses the
app's `Card`/`Row`/`Switch` components — check which are already imported and follow the profile
screen's `Switch` usage if present).

- [ ] **Step 1: Add the toggle**

Add imports as needed at the top:

```tsx
import { Switch } from 'react-native';
import { useMutation } from 'convex/react';
import { useRegisterForPush } from '@/lib/push';
```

Inside the component:

```tsx
  const me = useQuery(api.users.current);
  const clearPushToken = useMutation(api.users.clearPushToken);
  const registerForPush = useRegisterForPush();
  const pushOn = me?.pushToken != null;

  const togglePush = async (value: boolean) => {
    if (value) await registerForPush();
    else await clearPushToken();
  };
```

Render a labelled row with the `Switch` above the feed (match the screen's existing card/row
styling — use a `Card` + a row `View` with an `AppText` label and the `Switch`):

```tsx
  <Card padded={false} style={{ marginBottom: 18 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 15 }}>
      <AppText variant="body" weight={500}>
        Push notifications
      </AppText>
      <Switch value={pushOn} onValueChange={togglePush} />
    </View>
  </Card>
```

(Import `Card`, `AppText`, `View` if not already imported. `useQuery` and `api` are already used in
this file.)

- [ ] **Step 2: Typecheck + lint + tests**

Run: `npx tsc --noEmit && npx expo lint && npx jest`
Expected: tsc PASS; no new lint errors; all tests green (including `pushMessages.test.ts`).

- [ ] **Step 3: Commit**

```bash
git add src/app/settings/notifications.tsx
git commit -m "feat: push notifications toggle in settings"
```

---

## Task 8: Manual verification (requires EAS build)

Push cannot be tested in Expo Go or a bare simulator — it needs a dev/EAS build with APNs/FCM
credentials.

- [ ] **Step 1: Deploy the Convex functions**

Run `npx convex dev --once` to push the new mutations/action/query to your dev deployment (codegen
alone does NOT deploy functions).

- [ ] **Step 2: Build + credentials**

Ensure a dev build exists with push credentials: `eas credentials` (configure APNs + FCM) and an
`eas build --profile development` (or your beta profile) installed on two physical devices signed
into two different accounts, both members of the same trip.

- [ ] **Step 3: Walk the events**

- Enable push on both devices (create/join a trip triggers the permission prompt, or use the
  settings toggle). Confirm `users.pushToken` is set for both in the Convex dashboard.
- Device A logs an expense → Device B receives `A added <amount> · <title>`; A receives nothing.
- Contribution, trip close, and a third account joining each notify the other member(s).
- Toggle push off on Device B → `pushToken` cleared → B no longer receives pushes.

---

## Self-Review Notes

- **Spec coverage:** schema + token mutations (T1); pure builder + test (T2); recipient query +
  send action (T3); all four event sends (T4); expo-notifications + client register (T5);
  create/join triggers (T6); settings toggle (T7); manual/EAS matrix (T8). Generic close message
  and single-device token match the spec's stated v1 decisions. Out-of-scope items (multi-device,
  per-recipient amounts, deep-link) intentionally absent.
- **Type consistency:** `notifyTrip` args `{ tripId, actorId, title, body }` (T3) match every
  scheduler call in T4; `buildExpoPushMessages(tokens, title, body)` (T2) is called with that
  signature in T3; `setPushToken({ token })` / `clearPushToken()` (T1) match the client (T5) and
  settings (T7) call sites; `users.pushToken` (T1) is read in T3 (`recipientTokens`) and T7
  (toggle state).
- **Safety:** sends are `scheduler.runAfter(0, …)` fire-and-forget; the action swallows fetch
  failures; the client helper swallows permission/token errors — none can break a mutation or
  navigation.
