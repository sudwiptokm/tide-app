# Wire up trip creation — design

**Date:** 2026-06-30
**Status:** Approved
**Layer:** 1 of 4 (foundation). Later layers — real invite UI, deep-link config,
deferred cold-install — are separate specs.

## Problem

The trip-create screen (`src/app/trip/create.tsx`) is a static prototype:

- Members are hardcoded dummies (`['Mara', 'Theo', 'Priya']`).
- The "Add member or invite link" row just cycles fake sample names into local
  state; it generates no invite and does nothing real.
- The final CTA calls `router.replace('/(tabs)')` and **never calls the
  `trips.create` mutation** — so name, kitty, currency, and members are all
  discarded. No trip is persisted.

The backend (`trips.create`) is already real: it inserts a trip, makes the
creator the treasurer, and generates an `inviteCode`. The join flow
(`trip/join.tsx`, `trips.join`, `trips.preview`) is also real. Only the create
screen is disconnected.

## Decisions

- **Build Layer 1 only**: make creation persist a real trip. Real invite UI,
  Universal Links, and cold-install carry are later layers.
- **Members at creation = just you.** The creator is the sole (treasurer)
  member. Others join later via invite. No name-typing, no contacts picker.
- **Cold-install join = manual + clipboard** (recorded for a later layer; not
  built here). The invite already carries a plaintext code and `join.tsx`
  already accepts manual entry, so this works once invites are real.
- **After create, land on the trip detail screen** (`/trip/[id]`), not the
  invite screen.

## Flow

Four steps: **Name → Kitty → Currency → Review** (the old fake "Members" step is
replaced by "Review").

- **Name / Kitty / Currency**: inputs unchanged from today.
- **Review**: a summary card showing the trip name, kitty target, currency, and
  two notes — "You're the treasurer" and "Invite friends after creating". CTA:
  **Create trip**.

Removed from the screen: `friends` state, `SAMPLE_ADD`, the member `Card` list,
the dashed add-member row, and the "· assign treasurer" CTA suffix.

## Create action

`src/app/trip/create.tsx`:

```tsx
const createTrip = useMutation(api.trips.create);
const [busy, setBusy] = useState(false);
const [error, setError] = useState<string | null>(null);

const target = round2(parseFloat(targetStr) || 0);

const submit = async () => {
  setBusy(true);
  setError(null);
  try {
    const id = await createTrip({
      name: name.trim(),
      currency,
      kittyTarget: target,
      perPersonTarget: target, // 1 member at creation; recomputed on join
    });
    router.replace(`/trip/${id}`);
  } catch (e) {
    setError('Could not create the trip. Try again.');
    setBusy(false);
  }
};
```

- The Review-step CTA calls `submit`, shows a loading state while `busy`, and
  is disabled when `!name.trim() || target <= 0`.
- The Name-step "Continue" stays disabled until the name is non-empty (existing
  behavior).
- `kittyTarget` is parsed from the existing kitty-step input string.

## perPersonTarget correctness

A trip created with one member would have `perPersonTarget = kittyTarget / 1 =
kittyTarget`, which is wrong — the join screen shows the buy-in as
`trip.perPersonTarget`, so a new joiner would see the full kitty as their buy-in.

Fix: **recompute `perPersonTarget` on join.** In `trips.join` (`convex/trips.ts`),
after inserting the new membership, patch the trip:

```ts
const memberCount = (await membersOf(ctx, trip._id)).length;
await ctx.db.patch(trip._id, {
  perPersonTarget: round2(trip.kittyTarget / memberCount),
});
```

This mirrors the existing `updateKittyTarget` recompute logic and keeps the
per-person figure correct as the group grows. At creation we seed
`perPersonTarget = kittyTarget` (the single-member value).

Note: the existing early-return path in `trips.join` (when the user is already a
member) must NOT recompute — only recompute when a new membership is actually
inserted.

## Components / files

- **Modify** `src/app/trip/create.tsx`: replace the Members step with a Review
  step; remove dummy member state; wire `useMutation(api.trips.create)`; add
  busy/error state; navigate to `/trip/[id]` on success.
- **Modify** `convex/trips.ts` (`join` mutation): recompute `perPersonTarget`
  after a new membership is inserted.

## Data flow

Review → `submit` → `trips.create` inserts trip + treasurer membership +
activity, returns `tripId` → `router.replace('/trip/${tripId}')` → trip detail
renders via `api.trips.get` (live). Later, a friend opens an invite, hits
`join.tsx` → `trips.join` inserts their membership and recomputes
`perPersonTarget`; all subscribed screens update reactively.

## Edge cases

- Empty name or non-positive kitty target → Create disabled.
- `trips.create` throws → show inline error, re-enable the button, stay on
  Review (no navigation).
- Join early-return (already a member) → no perPersonTarget recompute, no
  duplicate membership (existing behavior preserved).

## Out of scope (later layers)

- Real QR encoding + killing the hardcoded "Jordan · pending" row in
  `trip/[id]/invite.tsx`.
- Universal Links / App Links domain config for `tide.app`.
- Deferred cold-install code carry (manual + clipboard).
- Contacts picker or member name entry at creation.

## Verification

- Unit/typecheck: `npm test`, `npx tsc --noEmit`, `npm run lint`.
- In-app (manual, needs Convex + Clerk): create a trip → confirm it persists and
  lands on its detail screen; join from a second account via invite code →
  confirm the joiner's buy-in (`perPersonTarget`) reflects the recomputed split.
