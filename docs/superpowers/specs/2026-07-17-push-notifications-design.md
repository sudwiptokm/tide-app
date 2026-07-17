# Push notifications — design

**Date:** 2026-07-17
**Goal:** Keep trip members in sync and drive re-engagement by pushing OS notifications when
someone logs an expense, tops up the kitty, closes the trip, or joins.

## Summary

Expo push notifications. The client registers for a push token (permission requested the first
time a user creates or joins a trip; toggleable in settings) and stores it on the user row. When
an event mutation fires, it schedules a fire-and-forget internal Convex **action** that looks up
the other members' tokens and POSTs to the Expo Push API. Convex mutations can't do network I/O,
so all sending goes through the scheduler + action, never blocking or breaking the mutation.

Non-goals (YAGNI): multi-device tokens, per-recipient "you owe £X" close message (generic v1),
deep-linking a tapped notification to the trip, badges/grouping, quiet hours, read receipts,
in-app foreground banners.

## Prerequisites (config the user runs, not code)

- `expo-notifications` installed (`npx expo install expo-notifications`).
- A **dev/EAS build** — push cannot be tested in Expo Go or a plain simulator.
- **APNs (iOS) + FCM (Android) credentials** via `eas credentials` (or auto during `eas build`).
- EAS `projectId` already present in `app.json` (`extra.eas.projectId = bdd09943-…`), used by
  `getExpoPushTokenAsync`.

## Backend

### Schema — `convex/schema.ts`
`users` gains `pushToken: v.optional(v.string())`. Single device — overwritten on each register;
`null`/absent means notifications are off for that user. No separate enabled flag (token presence
is the flag), no multi-device table.

### Token mutations — `convex/users.ts`
- `setPushToken({ token: v.string() })` → `patch(user._id, { pushToken: token })`.
- `clearPushToken()` → `patch(user._id, { pushToken: undefined })`.

### Pure message builder — `convex/lib/pushMessages.ts` (new, no Convex imports)
```ts
export type ExpoPushMessage = { to: string; title: string; body: string; sound: 'default' };
export function buildExpoPushMessages(tokens: string[], title: string, body: string): ExpoPushMessage[];
```
Maps each token → one message. Plain TS so it's unit-testable from jest (imported via relative
path). Empty `tokens` → empty array.

### Send path — `convex/push.ts` (new)
- `recipientTokens` — `internalQuery({ tripId, exceptUserId })`: read `memberships` by_trip, load
  each member user except `exceptUserId`, return the non-null `pushToken`s (`string[]`).
- `notifyTrip` — `internalAction({ tripId, actorId, title, body })`:
  1. `const tokens = await ctx.runQuery(internal.push.recipientTokens, { tripId, exceptUserId: actorId })`.
  2. If empty → return.
  3. `const messages = buildExpoPushMessages(tokens, title, body)`.
  4. `await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(messages) })` inside try/catch — a failed send (expired token, network) must never throw into the scheduler.

Uses `internalQuery`, `internalAction` from `./_generated/server` and `internal` from
`./_generated/api`.

### Wiring the events
After each event's existing `activity` insert, schedule the action (fire-and-forget):
```ts
await ctx.scheduler.runAfter(0, internal.push.notifyTrip, {
  tripId, actorId: user._id, title, body,
});
```
Copy per event (actor `displayName` + `trip.currency`/`name` are available server-side):

| Mutation | file:site | title | body |
|----------|-----------|-------|------|
| expense added | `convex/expenses.ts` `add` | `trip.name` | `${user.displayName} added ${trip.currency}${amount} · ${title}` |
| contribution | `convex/contributions.ts` `add` | `trip.name` | `${actor.displayName} topped up the kitty · ${trip.currency}${amount}` |
| trip closed | `convex/payouts.ts` `closeTrip` | `trip.name` | `Trip closed — time to settle up` |
| member joined | `convex/trips.ts` `join` | `trip.name` | `${user.displayName} joined ${trip.name}` |

Amounts use the existing `round2(amount).toFixed(2)` / `trip.currency` formatting already in those
files. Recipients always exclude the actor (handled by `exceptUserId`).

## Client

### `src/lib/push.ts` (new)
```ts
export async function registerForPush(): Promise<void>;
```
- No-op unless `Device.isDevice`.
- `requestPermissionsAsync()`; if not granted, return.
- `getExpoPushTokenAsync({ projectId })` where
  `projectId = Constants.expoConfig?.extra?.eas?.projectId`.
- Call the `users.setPushToken` mutation with the token string.
- Idempotent and safe to call repeatedly; swallows errors (never blocks navigation).

Because it needs a Convex mutation, `registerForPush` takes the `setPushToken` mutation fn as an
argument (called from a component that has the Convex hook), OR is a small hook
`useRegisterForPush()` returning a callback. **Chosen:** a `useRegisterForPush()` hook that wires
the mutation, keeping the Expo calls in `src/lib/push.ts` as a pure-ish `getPushToken()` helper.

### Registration triggers
- `src/app/trip/create.tsx` — after `createTrip` succeeds (before/around `router.replace`).
- `src/app/trip/join.tsx` — after `joinTrip` succeeds.
Calling on every create/join is fine (idempotent); the OS only prompts once.

### Settings toggle — `src/app/settings/notifications.tsx`
Add a "Push notifications" `Switch` above the existing feed:
- On state = `useQuery(api.users.current)?.pushToken != null`.
- Flip on → `registerForPush()` (requests permission + stores token).
- Flip off → `clearPushToken()`.

## Error handling

- `notifyTrip` wraps the fetch in try/catch and returns quietly on failure; the Expo API's
  per-message errors (e.g. `DeviceNotRegistered`) are ignored in v1 (future: prune dead tokens).
- Client registration swallows permission-denied and token errors — navigation is never blocked.
- Scheduling is `runAfter(0, …)`: if the action later fails, the original mutation has already
  committed successfully.

## Testing

- `src/lib/__tests__/pushMessages.test.ts` — `buildExpoPushMessages`:
  - one token → one message with `to/title/body/sound:'default'`;
  - multiple tokens → one message each, same title/body;
  - empty tokens → empty array.
- Manual (requires **EAS dev build + push credentials**, two accounts on two devices):
  - User A logs an expense → User B gets `A added … · …`; A gets nothing.
  - Contribution, close, join each notify the other member(s).
  - Settings toggle off → `pushToken` cleared → no further pushes.

## Verification notes (checked against the codebase)

- Event mutations already log `activity` and hold `user.displayName`, `trip.currency`, `trip.name`
  server-side (`expenses.add`, `contributions.add`, `payouts.closeTrip`, `trips.join`).
- `trips.create` is NOT wired (a new trip has only its creator — nobody to notify); the joiner
  case is `trips.join`.
- `expo-device` + `expo-constants` are already deps; `expo-notifications` is NOT (add it).
- `app.json` has `extra.eas.projectId`.

## Files touched

- `convex/schema.ts` — `users.pushToken`.
- `convex/users.ts` — `setPushToken`, `clearPushToken`.
- `convex/lib/pushMessages.ts` — new, pure builder.
- `convex/push.ts` — new, `recipientTokens` query + `notifyTrip` action.
- `convex/expenses.ts`, `convex/contributions.ts`, `convex/payouts.ts`, `convex/trips.ts` —
  schedule `notifyTrip` after the activity insert.
- `src/lib/push.ts` — `getPushToken` + `useRegisterForPush` hook.
- `src/lib/__tests__/pushMessages.test.ts` — new.
- `src/app/trip/create.tsx`, `src/app/trip/join.tsx` — call register on success.
- `src/app/settings/notifications.tsx` — Push toggle.
- `package.json` — `expo-notifications`.
