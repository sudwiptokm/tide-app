# Clipboard join bridge — design

**Date:** 2026-07-01
**Status:** Approved
**Layer:** 4 of 4. Layers 1 (create), 2 (invite UI), 3 (deep-link routing/config,
app-side) are shipped.

## Problem

Two gaps remain in the invite→join loop:

1. The invite screen's **"Copy" button is broken** — it calls `Share.share`
   (opens the OS share sheet) instead of copying anything to the clipboard
   (`src/app/trip/[id]/invite.tsx:70`).
2. Someone who receives an invite code but **doesn't have the app** installs it,
   opens it fresh, and has no smooth way to get the code into the Join screen.

The full "automatic" deferred-deep-link (tap link → App Store → install → app
auto-fills the code) requires a **web landing page on `tide.app`** that stashes
the code before the store redirect. The domain is not owned, so that automatic
path cannot be built. What *can* ship is the **manual clipboard bridge**: copy
the code, then paste it on the Join screen after install.

## Decisions

- **Copy copies the raw invite code** (e.g. `LISBON`), not the link. The
  Messages/WhatsApp/More buttons keep using `Share.share`.
- **Join gets an explicit "Paste code" button** (not auto-clipboard-read on
  mount) — avoids the iOS paste banner on every open and reads the clipboard
  only on user action.
- **Extraction is tolerant**: the Paste helper accepts either a bare code or a
  `.../j/CODE` link form (the clipboard might hold either), reusing the L3
  deep-link regex.
- Add `expo-clipboard` (installed via `npx expo install` for an SDK-compatible
  version).

## Components / files

### 1. Dependency

`npx expo install expo-clipboard`. API used: `Clipboard.setStringAsync(text)`
and `Clipboard.getStringAsync()`.

### 2. `extractInviteCode(text)` — `src/lib/deeplink.ts`

Add alongside `mapInvitePath` (shares the `/j/` regex):

```ts
/**
 * Pull an invite code out of arbitrary clipboard text: either a `.../j/CODE`
 * link (custom scheme or https) or a bare code. Returns the code (untrimmed of
 * case — the Join screen uppercases) or null if none is found.
 */
export function extractInviteCode(text: string): string | null {
  const trimmed = text.trim();
  const linkMatch = trimmed.match(/(?:^|\/)j\/([^/?#\s]+)/i);
  if (linkMatch) return linkMatch[1];
  // Bare code: the whole string is a plausible invite code.
  if (/^[A-Za-z0-9]{4,}$/.test(trimmed)) return trimmed;
  return null;
}
```

### 3. Invite "Copy" fix — `src/app/trip/[id]/invite.tsx`

- Import `* as Clipboard from 'expo-clipboard'`.
- Add local `copied` state.
- Change the Copy `Pressable`'s `onPress` (currently `Share.share`) to:
  `await Clipboard.setStringAsync(data.trip.inviteCode)` then set `copied = true`
  and reset it after ~1.5s (via `setTimeout`).
- Swap the label "Copy" → "Copied" and the `Copy` icon → a check while `copied`.
- The three Messages/WhatsApp/More buttons are unchanged (`Share.share`).

### 4. Join "Paste code" button — `src/app/trip/join.tsx`

In the manual-entry branch (the `!preview && !params.code` block, under the
`Input`), add a "Paste code" `Pressable`:

- `onPress`: `const t = await Clipboard.getStringAsync(); const c =
  extractInviteCode(t); if (c) setTyped(c); else` show a brief "No code found on
  clipboard" hint (local `pasteHint` state, cleared on next attempt / typing).
- Setting `typed` flows into the existing `code` derivation → `trips.preview`
  auto-loads the trip card.

### 5. Doc note — `docs/deep-linking.md`

Add a short "Cold install (no domain yet)" section: today the flow is copy code
→ install → Join → Paste. The automatic carry (web landing page copies the code
before the App Store redirect, app reads it on first launch) needs the `tide.app`
domain and is not built.

## Data flow

Sharer taps Copy → `inviteCode` on clipboard → sends the code in a message →
recipient installs + opens the app → Join → Paste → `extractInviteCode` fills
`typed` → `trips.preview` shows the trip → Join. Non-code clipboard content →
"No code found" hint, manual entry still available.

## Edge cases

- Empty / non-code clipboard: `extractInviteCode` returns null → hint shown, no
  crash.
- Clipboard holds a full `https://tide.app/j/CODE` or `tideapp://j/CODE`: the
  link branch extracts `CODE`.
- Bare code with surrounding spaces: `trim()` handles it.
- Copy pressed rapidly: `copied` state just re-sets; harmless.
- `Clipboard.getStringAsync()` returning `''`: treated as no code.

## Out of scope

- Web landing page / automatic deferred deep link (needs the `tide.app` domain).
- L3's server-side association files (same domain block).
- Auto-reading the clipboard on Join mount (explicit button chosen instead).

## Verification

- Unit: `extractInviteCode` jest tests — bare code `LISBON` → `LISBON`;
  `https://tide.app/j/ABC123` → `ABC123`; `tideapp://j/abc` → `abc`;
  `/j/XY` (len ≥ 4 after? "XY" is len 2) → handled by link branch (returns `XY`);
  empty / `"hello world"` (has space, not a bare code) → null; `"abc"` (len 3) →
  null.
- Typecheck/lint: `npx tsc --noEmit`, `npm run lint`, `npm test` green.
- Manual (dev): Invite → Copy shows "Copied" and clipboard holds the code; Join →
  Paste fills the field and the preview loads.
