# Clipboard Join Bridge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the invite "Copy" button to copy the raw invite code, and add a "Paste code" button to the Join screen so a freshly-installed user can paste an invite code.

**Architecture:** A tolerant pure helper `extractInviteCode` pulls a code from clipboard text (bare code or `.../j/CODE` link). The invite screen writes the code to the clipboard via `expo-clipboard`; the Join screen reads it back on an explicit Paste tap. The automatic (web-landing) cold-install carry remains domain-gated and is only documented.

**Tech Stack:** React Native, Expo Router, Convex, `expo-clipboard`, TypeScript, Jest (jest-expo).

---

## File Structure

- Modify: `package.json` / `package-lock.json` — add `expo-clipboard`.
- Modify: `src/lib/deeplink.ts` — add `extractInviteCode`.
- Modify: `src/lib/__tests__/deeplink.test.ts` — tests for `extractInviteCode`.
- Modify: `src/app/trip/[id]/invite.tsx` — Copy button writes to clipboard + "Copied" feedback.
- Modify: `src/app/trip/join.tsx` — "Paste code" button in the manual-entry branch.
- Modify: `docs/deep-linking.md` — cold-install note.

Testing note: `extractInviteCode` is pure and fully unit-tested. The two screen edits call `expo-clipboard` (no RN test library installed) and are verified by typecheck/lint + manual. Do not invent tests requiring uninstalled tooling.

---

## Task 1: Add `expo-clipboard`

**Files:** `package.json`, `package-lock.json`

- [ ] **Step 1: Install (SDK-compatible version)**

Run: `npx expo install expo-clipboard`
Expected: installs and adds `expo-clipboard` to `package.json` dependencies at a
version compatible with this Expo SDK.

- [ ] **Step 2: Typecheck baseline**

Run: `npx tsc --noEmit`
Expected: zero errors.

If install fails or breaks types, STOP and report BLOCKED with the error.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "build: add expo-clipboard"
```

---

## Task 2: `extractInviteCode` helper (TDD)

**Files:**
- Modify: `src/lib/deeplink.ts`
- Modify: `src/lib/__tests__/deeplink.test.ts`

- [ ] **Step 1: Add the failing test**

In `src/lib/__tests__/deeplink.test.ts`, change the import line to also import
`extractInviteCode`:

```ts
import { mapInvitePath, extractInviteCode } from '../deeplink';
```

Then append this describe block (after the existing `mapInvitePath` describe,
before the file's final line):

```ts
describe('extractInviteCode', () => {
  it('returns a bare code unchanged', () => {
    expect(extractInviteCode('LISBON')).toBe('LISBON');
  });

  it('extracts the code from an https invite link', () => {
    expect(extractInviteCode('https://tide.app/j/ABC123')).toBe('ABC123');
  });

  it('extracts the code from a custom-scheme link', () => {
    expect(extractInviteCode('tideapp://j/abc')).toBe('abc');
  });

  it('extracts from a link embedded in a longer message', () => {
    expect(extractInviteCode('Join my trip: https://tide.app/j/XY7Q9Z now')).toBe('XY7Q9Z');
  });

  it('trims surrounding whitespace on a bare code', () => {
    expect(extractInviteCode('  LISBON  ')).toBe('LISBON');
  });

  it('returns null for a non-code sentence', () => {
    expect(extractInviteCode('hello world')).toBeNull();
  });

  it('returns null for a too-short bare token', () => {
    expect(extractInviteCode('abc')).toBeNull();
  });

  it('returns null for empty text', () => {
    expect(extractInviteCode('')).toBeNull();
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx jest src/lib/__tests__/deeplink.test.ts`
Expected: FAIL — `extractInviteCode` is not exported.

- [ ] **Step 3: Implement**

Append to `src/lib/deeplink.ts`:

```ts
/**
 * Pull an invite code out of arbitrary clipboard text: either a `.../j/CODE`
 * link (custom scheme or https, possibly embedded in a longer message) or a
 * bare code. Returns the code (case preserved — the Join screen uppercases) or
 * null if none is found.
 */
export function extractInviteCode(text: string): string | null {
  const trimmed = text.trim();
  const linkMatch = trimmed.match(/(?:^|\/)j\/([^/?#\s]+)/i);
  if (linkMatch) return linkMatch[1];
  if (/^[A-Za-z0-9]{4,}$/.test(trimmed)) return trimmed;
  return null;
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npx jest src/lib/__tests__/deeplink.test.ts`
Expected: PASS (existing `mapInvitePath` tests + 8 new `extractInviteCode` tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/deeplink.ts src/lib/__tests__/deeplink.test.ts
git commit -m "feat: add extractInviteCode helper"
```

---

## Task 3: Copy button writes to clipboard — `invite.tsx`

**Files:**
- Modify: `src/app/trip/[id]/invite.tsx`

- [ ] **Step 1: Add imports + `useState`**

At the top of `src/app/trip/[id]/invite.tsx`:
- Add a React import line (the file currently has none):
  ```tsx
  import { useState } from 'react';
  ```
- Change the lucide import to add `Check`:
  ```tsx
  import { Copy, ChevronLeft, Check } from 'lucide-react-native';
  ```
- Add the clipboard import (with the other non-`@/` imports near the top):
  ```tsx
  import * as Clipboard from 'expo-clipboard';
  ```

- [ ] **Step 2: Add `copied` state**

Inside the `Invite` component, after the existing hooks (e.g. after
`const { isDark } = useTheme();`), add:

```tsx
  const [copied, setCopied] = useState(false);
```

- [ ] **Step 3: Rewire the Copy Pressable**

Find this block:

```tsx
        <Pressable
          onPress={() => Share.share({ message: `Join my Tide trip: https://${link}` })}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.duskBg, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 14 }}
        >
          <Copy size={15} color={colors.dusk} />
          <AppText variant="label" weight={700} style={{ color: colors.dusk }}>
            Copy
          </AppText>
        </Pressable>
```

Replace it with:

```tsx
        <Pressable
          onPress={async () => {
            await Clipboard.setStringAsync(data.trip.inviteCode);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.duskBg, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 14 }}
        >
          {copied ? <Check size={15} color={colors.dusk} /> : <Copy size={15} color={colors.dusk} />}
          <AppText variant="label" weight={700} style={{ color: colors.dusk }}>
            {copied ? 'Copied' : 'Copy'}
          </AppText>
        </Pressable>
```

Note: this copies the raw invite code (`data.trip.inviteCode`), not the link.
The three Messages/WhatsApp/More `Pressable`s below keep their `Share.share`
handlers unchanged — do not touch them (so `Share` stays imported and used).

- [ ] **Step 4: Typecheck + lint**

Run: `npx tsc --noEmit`
Expected: no errors referencing invite.tsx.
Run: `npm run lint`
Expected: no new errors in invite.tsx (confirm `Check` is used, `Share` still
used by the share buttons, `useState` used).

- [ ] **Step 5: Commit**

```bash
git add "src/app/trip/[id]/invite.tsx"
git commit -m "feat: copy the invite code to the clipboard"
```

---

## Task 4: "Paste code" button — `join.tsx`

**Files:**
- Modify: `src/app/trip/join.tsx`

- [ ] **Step 1: Add imports**

At the top of `src/app/trip/join.tsx`:
- Add the clipboard import:
  ```tsx
  import * as Clipboard from 'expo-clipboard';
  ```
- Add the helper import (near the other `@/` imports):
  ```tsx
  import { extractInviteCode } from '@/lib/deeplink';
  ```

- [ ] **Step 2: Add `pasteHint` state**

Inside `JoinTrip`, near the existing `const [typed, setTyped] = useState('');`,
add:

```tsx
  const [pasteHint, setPasteHint] = useState('');
```

- [ ] **Step 3: Add the Paste button in the manual-entry branch**

In the manual-entry branch (the `!preview && !params.code ? ( ... )` block),
immediately AFTER the `<Input ... />` element and before the closing `</>`, add:

```tsx
          <Pressable
            onPress={async () => {
              const t = await Clipboard.getStringAsync();
              const c = extractInviteCode(t ?? '');
              if (c) {
                setTyped(c);
                setPasteHint('');
              } else {
                setPasteHint('No code found on your clipboard.');
              }
            }}
            style={{ marginTop: 14, alignSelf: 'flex-start' }}
            hitSlop={8}
          >
            <AppText variant="body" tone="dusk" weight={600}>
              Paste code
            </AppText>
          </Pressable>
          {pasteHint ? (
            <AppText variant="bodySm" tone="muted" style={{ marginTop: 8 }}>
              {pasteHint}
            </AppText>
          ) : null}
```

`Pressable` and `AppText` are already imported. `setTyped` already exists and
feeds the existing `code` derivation, so pasting a code makes
`trips.preview` load the trip card. `tone="dusk"` is already used elsewhere in
this file.

- [ ] **Step 4: Typecheck + lint**

Run: `npx tsc --noEmit`
Expected: no errors referencing join.tsx.
Run: `npm run lint`
Expected: no new errors in join.tsx.

- [ ] **Step 5: Commit**

```bash
git add "src/app/trip/join.tsx"
git commit -m "feat: add paste-code button to the join screen"
```

---

## Task 5: Doc note — cold install

**Files:**
- Modify: `docs/deep-linking.md`

- [ ] **Step 1: Append a section**

Add to the end of `docs/deep-linking.md`:

```markdown
## Cold install (no domain yet)

Today's flow when the recipient does not have the app: the sharer taps **Copy**
on the invite screen (copies the raw code), sends it in a message; the recipient
installs the app, opens **Join a trip**, and taps **Paste code** to fill it in.

The fully automatic carry — tapping `https://tide.app/j/CODE`, being sent to the
App Store, and the app auto-filling the code on first launch — needs a web
landing page on `tide.app` that stashes the code before the store redirect. That
is blocked on owning the domain and is not built.
```

- [ ] **Step 2: Commit**

```bash
git add docs/deep-linking.md
git commit -m "docs: note the manual cold-install clipboard flow"
```

---

## Task 6: End-to-end verification

**Files:** none (verification).

- [ ] **Step 1: Unit suite + typecheck + lint**

Run: `npm test` then `npx tsc --noEmit` then `npm run lint`
Expected: all suites pass (settle, kitty, deeplink incl. new extractInviteCode);
zero type errors; no new lint errors.

- [ ] **Step 2: Confirm wiring**

Confirm `invite.tsx` Copy calls `Clipboard.setStringAsync(data.trip.inviteCode)`;
`join.tsx` Paste calls `Clipboard.getStringAsync()` → `extractInviteCode` →
`setTyped`. Confirm `extractInviteCode` is exported from `@/lib/deeplink`.

- [ ] **Step 3: Manual test (dev build/simulator; note if unavailable)**

Invite screen → tap Copy → label shows "Copied"; paste elsewhere shows the code.
Join screen (manual entry) → tap "Paste code" → the field fills with the code and
the trip preview loads. Non-code clipboard → "No code found on your clipboard."

---

## Self-Review

**Spec coverage:**
- Add `expo-clipboard` → Task 1. ✓
- `extractInviteCode` (bare code or `.../j/CODE`, tolerant) + tests → Task 2. ✓
- Copy copies raw code + "Copied" feedback; share buttons unchanged → Task 3. ✓
- Explicit "Paste code" button → reads clipboard → extract → prefill; hint on
  miss → Task 4. ✓
- Doc note that automatic carry is domain-gated → Task 5. ✓
- Out of scope (web landing page, auto-clipboard-on-mount, association files) →
  not built. ✓

**Placeholder scan:** No TBD/TODO; all code steps are complete.

**Type consistency:** `extractInviteCode(text: string): string | null` identical
in Task 2 (definition), Task 4 (call). Copy uses `data.trip.inviteCode` (the
field `trips.get` returns). `setTyped` is the existing state setter.
`Clipboard.setStringAsync` / `getStringAsync` are the expo-clipboard API used
consistently.
