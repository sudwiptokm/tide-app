# Deep-Link Routing + Config Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Route invite deep links (custom scheme now, `https://tide.app` later) to the existing Join screen with the code prefilled, and add the (currently inert) Universal/App Link config.

**Architecture:** A pure `mapInvitePath` helper rewrites any invite path to `/trip/join?code=CODE`; expo-router's `+native-intent.ts` applies it to every inbound deep link. `app.json` gains `associatedDomains` + `intentFilters` config that stays dormant until the `tide.app` domain serves association files (documented for later).

**Tech Stack:** Expo Router (`+native-intent`), React Native, TypeScript, Jest (jest-expo).

---

## File Structure

- Create: `src/lib/deeplink.ts` — pure `mapInvitePath(path)` rewrite helper.
- Create: `src/lib/__tests__/deeplink.test.ts` — unit tests.
- Create: `src/app/+native-intent.ts` — expo-router deep-link redirect hook.
- Modify: `app.json` — `ios.associatedDomains` + `android.intentFilters`.
- Create: `docs/deep-linking.md` — association files + test steps for when the domain exists.

Testing note: the only real logic is `mapInvitePath` (pure, fully unit-tested). `+native-intent.ts` is a one-line delegation verified by typecheck; the config and doc are verified by inspection + `npx expo config`. No device automation is available here.

---

## Task 1: `mapInvitePath` helper (TDD)

**Files:**
- Create: `src/lib/deeplink.ts`
- Test: `src/lib/__tests__/deeplink.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/__tests__/deeplink.test.ts`:

```ts
import { mapInvitePath } from '../deeplink';

describe('mapInvitePath', () => {
  it('maps a leading-slash invite path', () => {
    expect(mapInvitePath('/j/ABC123')).toBe('/trip/join?code=ABC123');
  });

  it('maps a host-form invite path (custom scheme)', () => {
    expect(mapInvitePath('j/ABC123')).toBe('/trip/join?code=ABC123');
  });

  it('maps a full https invite URL', () => {
    expect(mapInvitePath('https://tide.app/j/ABC123')).toBe('/trip/join?code=ABC123');
  });

  it('preserves case (join screen uppercases later)', () => {
    expect(mapInvitePath('j/abc')).toBe('/trip/join?code=abc');
  });

  it('ignores a query string after the code', () => {
    expect(mapInvitePath('/j/ABC123?ref=x')).toBe('/trip/join?code=ABC123');
  });

  it('returns null for non-invite paths', () => {
    expect(mapInvitePath('/trip/join')).toBeNull();
    expect(mapInvitePath('/(tabs)')).toBeNull();
    expect(mapInvitePath('/trip/abc/settle')).toBeNull();
  });

  it('returns null when the code is empty', () => {
    expect(mapInvitePath('j/')).toBeNull();
    expect(mapInvitePath('/j/')).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest src/lib/__tests__/deeplink.test.ts`
Expected: FAIL — cannot find module `../deeplink`.

- [ ] **Step 3: Write minimal implementation**

Create `src/lib/deeplink.ts`:

```ts
/**
 * Map an incoming deep-link path to an in-app route.
 *
 * Invite links — custom scheme `tideapp://j/CODE`, host/path forms `j/CODE` and
 * `/j/CODE`, or (once the domain is live) `https://tide.app/j/CODE` — become the
 * Join screen with the code as a query param. Anything else returns null so the
 * caller can pass the original path through unchanged.
 */
export function mapInvitePath(path: string): string | null {
  const match = path.match(/(?:^|\/)j\/([^/?#]+)/i);
  if (!match) return null;
  const code = match[1].trim();
  if (!code) return null;
  return `/trip/join?code=${encodeURIComponent(code)}`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest src/lib/__tests__/deeplink.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/deeplink.ts src/lib/__tests__/deeplink.test.ts
git commit -m "feat: add mapInvitePath deep-link helper"
```

---

## Task 2: `+native-intent.ts` redirect hook

**Files:**
- Create: `src/app/+native-intent.ts`

- [ ] **Step 1: Create the hook**

Create `src/app/+native-intent.ts`:

```ts
import { mapInvitePath } from '@/lib/deeplink';

/**
 * expo-router calls this for every inbound deep link (cold or warm start).
 * Invite links are rewritten to the Join screen; everything else is unchanged.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return mapInvitePath(path) ?? path;
}
```

- [ ] **Step 2: Verify the expo-router API**

Confirm expo-router 56 supports the `+native-intent.ts` file with a
`redirectSystemPath({ path, initial })` export returning a path string. Check
the installed docs/types under `node_modules/expo-router` (the file must live at
the `app/` root, i.e. `src/app/+native-intent.ts`, matching this project's
`app/` location). If the signature differs in this version, adjust to match the
installed API rather than guessing.

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: zero errors.

- [ ] **Step 4: Commit**

```bash
git add "src/app/+native-intent.ts"
git commit -m "feat: route invite deep links to the join screen"
```

---

## Task 3: `app.json` Universal/App Link config

**Files:**
- Modify: `app.json`

- [ ] **Step 1: Add `associatedDomains` to the `ios` block**

In `app.json`, the `ios` block currently is:

```json
    "ios": {
      "bundleIdentifier": "com.tide.app"
    },
```

Change it to:

```json
    "ios": {
      "bundleIdentifier": "com.tide.app",
      "associatedDomains": ["applinks:tide.app"]
    },
```

- [ ] **Step 2: Add `intentFilters` to the `android` block**

The `android` block currently is:

```json
    "android": {
      "package": "com.tide.app",
      "adaptiveIcon": {
        "backgroundColor": "#E6F4FE",
        "foregroundImage": "./assets/images/android-icon-foreground.png",
        "backgroundImage": "./assets/images/android-icon-background.png",
        "monochromeImage": "./assets/images/android-icon-monochrome.png"
      },
      "predictiveBackGestureEnabled": false
    },
```

Add an `intentFilters` array (insert after `"predictiveBackGestureEnabled": false,`
— note the added comma):

```json
    "android": {
      "package": "com.tide.app",
      "adaptiveIcon": {
        "backgroundColor": "#E6F4FE",
        "foregroundImage": "./assets/images/android-icon-foreground.png",
        "backgroundImage": "./assets/images/android-icon-background.png",
        "monochromeImage": "./assets/images/android-icon-monochrome.png"
      },
      "predictiveBackGestureEnabled": false,
      "intentFilters": [
        {
          "action": "VIEW",
          "autoVerify": true,
          "data": [{ "scheme": "https", "host": "tide.app", "pathPrefix": "/j" }],
          "category": ["BROWSABLE", "DEFAULT"]
        }
      ]
    },
```

- [ ] **Step 3: Verify the config parses**

Run: `npx expo config --type public > /dev/null && echo OK`
Expected: prints `OK` (Expo parsed `app.json` without error). If `expo config`
is unavailable offline, instead validate JSON with
`node -e "JSON.parse(require('fs').readFileSync('app.json','utf8')); console.log('valid json')"`
Expected: `valid json`.

- [ ] **Step 4: Commit**

```bash
git add app.json
git commit -m "build: add universal/app link config for tide.app"
```

---

## Task 4: Deep-linking doc

**Files:**
- Create: `docs/deep-linking.md`

- [ ] **Step 1: Write the doc**

Create `docs/deep-linking.md`:

```markdown
# Deep linking

Invite links open the app on the Join screen with the code prefilled. Routing is
handled by `src/app/+native-intent.ts` → `mapInvitePath` (`src/lib/deeplink.ts`),
which rewrites `.../j/CODE` to `/trip/join?code=CODE`.

## Works today (no domain needed)

Custom-scheme links work whenever the app is installed:

    npx uri-scheme open "tideapp://j/ABC123" --ios
    npx uri-scheme open "tideapp://j/ABC123" --android

Expected: the app opens on the Join screen with `ABC123` prefilled.

## Universal Links / App Links (needs the tide.app domain)

`app.json` already declares `applinks:tide.app` (iOS) and an `autoVerify`
intent filter for `https://tide.app/j/*` (Android). These stay inert until the
domain serves the two association files below over HTTPS.

### iOS — host at `https://tide.app/.well-known/apple-app-site-association`

Serve as `application/json`, no file extension:

    {
      "applinks": {
        "apps": [],
        "details": [
          {
            "appID": "<APPLE_TEAM_ID>.com.tide.app",
            "paths": ["/j/*"]
          }
        ]
      }
    }

`<APPLE_TEAM_ID>` comes from the Apple Developer account (Membership → Team ID).

### Android — host at `https://tide.app/.well-known/assetlinks.json`

    [
      {
        "relation": ["delegate_permission/common.handle_all_urls"],
        "target": {
          "namespace": "android_app",
          "package_name": "com.tide.app",
          "sha256_cert_fingerprints": ["<ANDROID_RELEASE_SHA256>"]
        }
      }
    ]

`<ANDROID_RELEASE_SHA256>` is the release signing key fingerprint (from the
keystore via `keytool -list -v`, or Play Console → App integrity).

After hosting both files, rebuild (EAS) and re-test with real
`https://tide.app/j/CODE` links.
```

- [ ] **Step 2: Commit**

```bash
git add docs/deep-linking.md
git commit -m "docs: document deep-link association files and testing"
```

---

## Task 5: End-to-end verification

**Files:** none (verification).

- [ ] **Step 1: Full unit suite + typecheck + lint**

Run: `npm test` then `npx tsc --noEmit` then `npm run lint`
Expected: all suites pass (settle, kitty, deeplink); zero type errors; no new
lint errors in the new files.

- [ ] **Step 2: Confirm the wiring reads end-to-end**

Confirm `src/app/+native-intent.ts` imports `mapInvitePath` from `@/lib/deeplink`
and returns its result or the original path; confirm `mapInvitePath` returns
`/trip/join?code=…` and that `src/app/trip/join.tsx` reads
`useLocalSearchParams<{ code?: string }>()` (so the rewritten route feeds the
screen). No code change expected — just verify the contract holds.

- [ ] **Step 3: Manual device test (requires a dev build / simulator)**

Run: `npx uri-scheme open "tideapp://j/ABC123" --ios`
Expected: app opens on the Join screen with `ABC123` prefilled and the trip
preview loading. (Cannot run in this sandbox; note as pending if unavailable.)

---

## Self-Review

**Spec coverage:**
- `mapInvitePath` helper → Task 1. ✓
- `+native-intent.ts` using the helper → Task 2. ✓
- `app.json` `associatedDomains` + `intentFilters` (inert) → Task 3. ✓
- Doc with AASA + assetlinks (placeholders for Team ID / SHA256) + test steps →
  Task 4. ✓
- Deep link → Join with code prefilled data flow → Tasks 1+2 (+ Task 5 verify). ✓
- Edge cases (non-invite passthrough, empty code, case, query string) → Task 1
  tests. ✓
- Out-of-scope (hosting files, store-fallback page, link-text change, clipboard)
  → not touched. ✓

**Placeholder scan:** The only `<...>` tokens are `<APPLE_TEAM_ID>` /
`<ANDROID_RELEASE_SHA256>` in the doc — intentional external values, clearly
labeled with where to get them, not plan gaps. No code steps are vague.

**Type consistency:** `mapInvitePath(path: string): string | null` signature
identical in Task 1 (definition) and Task 2 (call). Return shape
`/trip/join?code=…` matches `join.tsx`'s `code` param throughout.
