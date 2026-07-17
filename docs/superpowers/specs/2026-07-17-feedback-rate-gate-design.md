# In-app feedback + rate-gate — design

**Date:** 2026-07-17
**Goal:** Retention. Capture churn signal at the emotional peak (first trip close-out) and
route happy users to the App Store while keeping unhappy feedback private and actionable.

## Summary

After a user's **first** trip close-out, a one-time bottom-sheet prompt asks how settling up
felt. Happy users are forwarded to the native App Store review prompt; unhappy users get an
in-app text box whose message is stored in Convex. The prompt fires once per user, ever, gated
by a per-user flag that mirrors the existing `guideBannerDismissed` pattern.

Non-goals for this iteration (YAGNI): manual "send feedback" settings row, star ratings,
chatbot, in-app feedback viewer (feedback is read in the Convex dashboard), social sharing,
periodic re-prompting.

## Data model (Convex)

### New table `feedback` (`convex/schema.ts`)

```ts
feedback: defineTable({
  userId: v.id('users'),
  tripId: v.optional(v.id('trips')),          // context: which trip prompted it
  sentiment: v.union(v.literal('happy'), v.literal('unhappy')),
  message: v.optional(v.string()),            // populated only on the unhappy branch
  appVersion: v.optional(v.string()),         // from expo-constants, for triage
}).index('by_user', ['userId']),
```

`_creationTime` is built in — no explicit timestamp field.

### New per-user flag (`users` table)

Add `feedbackPromptSeen: v.optional(v.boolean())` alongside `guideBannerDismissed`. Absent /
`false` = never prompted. Set to `true` the first time the prompt is shown-and-resolved OR
dismissed — either path closes the loop so the user is never asked again.

## Backend functions (`convex/`)

### `feedback.ts` (new file)

- `submit` — mutation. Args: `{ sentiment, message?, tripId?, appVersion? }`.
  Resolves the current user via the existing auth helper (same as other mutations), inserts a
  `feedback` row, and patches `users.feedbackPromptSeen = true` in the same mutation. Idempotent
  intent: if `feedbackPromptSeen` is already true it still inserts (defensive; UI won't call it
  twice).

### `users.ts`

- `markFeedbackSeen` — mutation, no args. Patches `feedbackPromptSeen = true`. Copy of
  `dismissGuideBanner` (`convex/users.ts:164`) with the field renamed. Used for the
  dismiss-without-answering path.
- Ensure the `current` query (returns the user doc) surfaces `feedbackPromptSeen` — it returns
  the full doc already, so no change beyond the schema field.

## Trigger

In `src/app/trip/[id]/recap.tsx`:

- Read `user = useQuery(api.users.current)` and the existing `data` (trip) query.
- Show the sheet when **all** hold: `data.trip.status === 'closed'` AND
  `user?.feedbackPromptSeen !== true` AND the queries have loaded.
- Gate presentation behind a local `useState` that latches once, so a reactive flag update
  (after submit) doesn't cause re-open flicker within the same mount.
- Recap is where both treasurer (post-close) and members (viewing the closed trip) land, so a
  single mount point covers everyone. First closed trip a user sees wins; the flag makes it
  once-ever regardless of how many trips close.

## UI flow (sentiment fork)

Component `src/components/FeedbackSheet.tsx` (new):

```
Sheet title: "How was settling up on Tide?"
[ 🙂 Good ]   [ 🙁 Not great ]
   │
   ├─ 🙂 Good
   │    → feedback.submit({ sentiment: 'happy', tripId, appVersion })
   │    → import * as StoreReview from 'expo-store-review'
   │      if (await StoreReview.isAvailableAsync()) await StoreReview.requestReview()
   │      else: no-op
   │    → close sheet
   │
   └─ 🙁 Not great
        → swap sheet body to a multiline Input (reuse ui/Input, multiline via rest props)
          prompt: "What would you change?"  [Send]
        → feedback.submit({ sentiment: 'unhappy', message, tripId, appVersion })
        → confirmation line "Thanks — we read every one."  → close
```

- **Dismiss** (swipe down / backdrop tap / close affordance) with no choice made →
  `users.markFeedbackSeen()` then close. No nag.
- `appVersion` from `expo-constants` (`Constants.expoConfig?.version`).
- OS rate-limits `requestReview()`; our flag additionally guarantees a single ask.

## Presentation mechanics

Use React Native's `Modal` (`transparent`, `animationType="slide"`) rendered inside
`recap.tsx`, styled as a bottom sheet with theme tokens — matching the app's calming look
(`Screen`, `Button`, `AppText`, `useColors`). Not an expo-router modal route: the prompt is
conditional on mount state, so a co-located overlay is simpler than a dedicated route and
avoids nav-stack juggling. (The app's `add`/`expense` screens use router modal routes; those
are user-initiated navigations, a different case.)

## Dependencies

- Add `expo-store-review` (Expo SDK 56 module — install via `npx expo install expo-store-review`).
- `expo-constants` already a dependency.

## Error handling

- `submit` mutation failure: catch, keep the sheet open, show inline error, let the user retry
  or dismiss. Never block closing the sheet on a network error — if the mutation fails on the
  unhappy branch, still allow close; the flag simply won't be set and they may be re-asked later
  (acceptable — better than trapping them).
- `StoreReview.isAvailableAsync()` false (simulator, unsupported): silently skip; the happy
  feedback row is already recorded, which is the retention signal that matters.

## Testing

- Convex: unit-test `feedback.submit` inserts a row and flips `feedbackPromptSeen`;
  `markFeedbackSeen` flips the flag without inserting.
- Trigger logic: extract the "should show" predicate to a pure helper and test it against the
  matrix of `{ status, feedbackPromptSeen, loaded }`.
- Manual: close a trip → recap shows sheet once; happy → store prompt (device); unhappy → text
  → row in Convex; re-open recap → no sheet; second trip close → no sheet.

## Files touched

- `convex/schema.ts` — `feedback` table + `feedbackPromptSeen` field.
- `convex/feedback.ts` — new, `submit`.
- `convex/users.ts` — `markFeedbackSeen`.
- `src/components/FeedbackSheet.tsx` — new.
- `src/app/trip/[id]/recap.tsx` — mount + trigger.
- `package.json` — `expo-store-review`.
