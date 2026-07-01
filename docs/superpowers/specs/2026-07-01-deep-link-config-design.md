# Deep-link routing + config — design

**Date:** 2026-07-01
**Status:** Approved
**Layer:** 3 of 4. Layers 1 (wire trip creation) and 2 (real invite UI) are
shipped. Layer 4 (deferred cold-install carry) is a later spec.

## Problem

An invite link should open the app on the Join screen with the invite code
prefilled. Today:

- The app's URL scheme is `tideapp` (`app.json`); there is **no**
  `ios.associatedDomains` and **no** `android.intentFilters`, so
  `https://tide.app/...` links are not associated with the app.
- There is **no route** mapping an invite path (`/j/CODE`) to anything. The Join
  screen (`src/app/trip/join.tsx`) reads a `?code=` param but nothing routes a
  deep link to it.

**Constraint (confirmed):** the `tide.app` domain is **not owned yet**. Universal
Links (iOS) and App Links (Android) require hosting
`apple-app-site-association` + `assetlinks.json` over HTTPS on the domain, so the
`https://` path cannot be made to work here. Custom-scheme links
(`tideapp://…`) need no domain — they work with the app installed.

## Scope

Build what works without the domain, and make the domain-dependent parts
config-ready:

- **In scope:** in-app routing so an invite deep link (custom scheme now, https
  later) lands on the Join screen with the code; the app-side Universal/App Link
  config (inert until the domain serves association files); a doc with the exact
  association files + test steps.
- **Out of scope:** hosting the association files (needs the domain); a
  store-fallback web landing page and cold-install code carry (Layer 4);
  changing the shared link text; the "Copy button should copy" fix (Layer 4).

## Decisions

- Rewrite invite paths to the existing Join screen via expo-router's
  `+native-intent.ts` `redirectSystemPath` hook — do not add a new screen (DRY;
  `join.tsx` already handles `?code=`).
- Put the rewrite logic in a pure, unit-tested helper so it is testable without a
  device and robust to path-shape differences between custom-scheme and https
  links.
- Add `applinks:tide.app` config now even though it is inert, so a future domain
  launch is a hosting change only, not an app change.

## Components / files

### 1. Pure helper — `src/lib/deeplink.ts`

```ts
/**
 * Map an incoming deep-link path to an in-app route.
 * Invite links (custom scheme `tideapp://j/CODE`, or https `.../j/CODE`) become
 * the Join screen with the code as a query param. Anything else returns null
 * (caller passes the original path through unchanged).
 */
export function mapInvitePath(path: string): string | null {
  // Strip a scheme+host prefix if present, then look for a `j/<code>` segment.
  // Custom-scheme links can arrive as `j/CODE` (host=j) or `/j/CODE`; https
  // links arrive as `https://tide.app/j/CODE`.
  const match = path.match(/(?:^|\/)j\/([^/?#]+)/i);
  if (!match) return null;
  const code = match[1].trim();
  if (!code) return null;
  return `/trip/join?code=${encodeURIComponent(code)}`;
}
```

Its exact return shape (`/trip/join?code=…`) is what `join.tsx`'s
`useLocalSearchParams<{ code?: string }>()` consumes.

### 2. Native intent — `src/app/+native-intent.ts`

```ts
import { mapInvitePath } from '@/lib/deeplink';

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return mapInvitePath(path) ?? path;
}
```

expo-router calls this for every inbound deep link (cold or warm start) and
navigates to the returned path.

### 3. `app.json` config (inert until the domain is live)

- `ios.associatedDomains`: `["applinks:tide.app"]`.
- `android.intentFilters`: an `autoVerify` VIEW filter for
  `https://tide.app/j/*` (`action.VIEW`, categories `DEFAULT` + `BROWSABLE`).

These are recognized Expo config keys applied at prebuild/EAS build; they add no
native code and stay dormant until `tide.app` serves valid association files.

### 4. Doc — `docs/deep-linking.md`

Documents, for when the domain exists:
- `apple-app-site-association` JSON to host at `https://tide.app/.well-known/`
  with `appID = <APPLE_TEAM_ID>.com.tide.app` (bundle id known; Team ID is a
  placeholder — from the Apple Developer account) and `paths: ["/j/*"]`.
- `assetlinks.json` with `package_name = com.tide.app` and
  `sha256_cert_fingerprints = ["<ANDROID_RELEASE_SHA256>"]` (placeholder — from
  the release keystore / Play Console).
- Test steps: `npx uri-scheme open tideapp://j/ABC123 --ios` (and `--android`)
  routes to Join with `ABC123` prefilled; how to verify universal links once
  hosted.

## Data flow

Deep link (`tideapp://j/ABC123`) → OS opens app → expo-router calls
`redirectSystemPath({ path })` → `mapInvitePath` returns
`/trip/join?code=ABC123` → Join screen renders, `useLocalSearchParams` reads
`code=ABC123` → `trips.preview` shows the trip → Join. Non-invite paths return
unchanged and route normally.

## Edge cases

- Non-invite path (`/trip/5/settle`, `/(tabs)`): `mapInvitePath` returns null →
  passed through unchanged.
- Missing/empty code (`tideapp://j/` or `tideapp://j`): returns null → falls
  through (Join screen's manual-entry fallback still reachable via normal nav).
- Case: `join.tsx` uppercases the code and `trips.preview`/`join` uppercase on
  the backend, so any case in the link works.
- https link before the domain is verified: the OS just opens the browser (no
  app association yet) — expected until hosting lands.

## Verification

- Unit: `mapInvitePath` jest tests — `/j/ABC` → `/trip/join?code=ABC`; host-form
  `j/ABC` → same; `https://tide.app/j/ABC` → same; lowercase `j/abc` handled;
  `/trip/join` and `/(tabs)` → null; `j/` (empty) → null.
- Typecheck/lint: `npx tsc --noEmit`, `npm run lint`, `npm test` green.
- Manual (dev, app installed): `npx uri-scheme open tideapp://j/ABC123 --ios`
  opens the Join screen with `ABC123` prefilled.
