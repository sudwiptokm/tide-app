# Real invite UI — design

**Date:** 2026-06-30
**Status:** Approved
**Layer:** 2 of 4. Layer 1 (wire trip creation) is shipped. Layers 3 (deep-link
config) and 4 (deferred cold-install) are later specs.

## Problem

`src/app/trip/[id]/invite.tsx` is half-real:

- The QR code (`FauxQR`) is **decorative** — a deterministic pseudo-random module
  grid. It encodes nothing, so scanning it does nothing.
- The roster shows a hardcoded **"Jordan · invite pending"** row with a Resend
  button. There is no pending-invite data model, so this is pure mock.
- The screen already fetches real trip data via `api.trips.get` (including the
  member list and `inviteCode`) but does not use it for the QR or roster.

The share link string (`tide.app/j/{slug}`) and `Share.share` calls are real.

## Decisions

- **QR encodes the raw invite code** (`trip.inviteCode`, e.g. `LISBON`). A
  scanner surfaces the code; the joiner enters it on the Join screen
  (`trip/join.tsx`), which uppercases input, so the code is case-safe. This
  works today without deep-link configuration (L3).
- **Roster shows real current members** from `api.trips.get`. The fake pending
  row is removed. No pending-invite concept is built (no backend data exists for
  it; that would be its own feature).
- **Add `react-native-qrcode-svg`** to render the QR. It draws via the
  `react-native-svg` already in the project. Fallback if it has RN 0.85 /
  React 19 install or compat trouble: `qrcode-svg` (pure-JS path generator)
  rendered with `react-native-svg` directly.

## Components

### 1. Dependency

Add `react-native-qrcode-svg` (and its peer, already present:
`react-native-svg`). It exports a default `QRCode` component.

### 2. Real QR (replaces `FauxQR`)

In `invite.tsx`, replace the `<FauxQR />` usage and delete the `FauxQR`
function. Render:

```tsx
<QRCode
  value={trip.inviteCode}
  size={200}
  ecl="H"
  color={fg}
  backgroundColor={colors.card}
/>
```

- `fg` is the existing foreground color computed in the component
  (`isDark ? '#ECEAE2' : '#2B2E36'`); keep that derivation.
- ECL `"H"` = high error correction for scan robustness.
- No embedded logo (the centered tide-mark overlay is dropped to guarantee
  scannability; logo embed can be a later polish).

### 3. Real roster (replaces the "Jordan · pending" block)

Remove the dashed pending-member `View` (the one containing "Jordan" and
"Resend"). Replace with a list built from `data.members`:

- A small header: `{data.members.length} in this trip`.
- One row per member: `Avatar` (using `m.initials`, `m.avatarColor`,
  `m.imageUrl`, and `treasurer={m.role === 'treasurer'}`) + the member's
  `displayName`, with a muted "(you)" suffix when `m.userId === data.currentUserId`.

`data.members` and `data.currentUserId` are already returned by `api.trips.get`
(each member has `userId`, `displayName`, `initials`, `avatarColor`, `imageUrl`,
`role`).

### 4. Copy updates

- Update the top caption. Current text mentions a non-existent "pending member
  until they accept" flow. Replace with: "Scan or share the code to bring
  someone into the trip."
- Keep the link row (`tide.app/j/{slug}`), the Copy button, and the
  Messages/WhatsApp/More share buttons exactly as they are.

## Data flow

`invite.tsx` already subscribes to `api.trips.get`. The QR reads
`trip.inviteCode`; the roster reads `data.members` / `data.currentUserId`. All
reactive — if a member joins while the screen is open, the roster updates and the
count grows.

## Edge cases

- Loading: the existing `data === undefined` branch (shows "Loading…") is kept.
- Single member (just the creator): roster shows one row "(you)", header "1 in
  this trip". Valid.
- `inviteCode` is always present (set at trip creation), so the QR always has a
  value.

## Out of scope

- Pending-invite tracking (invited-but-not-joined state) — its own feature/data
  model.
- Deep-link resolution so the link/QR opens the app (Layer 3).
- Making "Copy" actually copy to the clipboard instead of opening the share
  sheet — needs `expo-clipboard`; folded into Layer 4's clipboard work. Flagged,
  not fixed here.
- Embedding the tide logo in the QR center.

## Verification

- `npm install` succeeds; `npx tsc --noEmit`, `npm run lint`, `npm test` green.
- In-app (manual, needs Convex + Clerk): open a trip's Invite screen → the QR
  scans to the invite code; the roster lists the real members with "(you)" and
  treasurer marks; no "Jordan" anywhere.
