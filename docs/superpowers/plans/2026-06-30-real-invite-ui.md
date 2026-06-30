# Real Invite UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `trip/[id]/invite.tsx` show a scannable QR of the invite code and the real member roster, replacing the decorative QR and the hardcoded "Jordan · pending" row.

**Architecture:** Add `react-native-qrcode-svg` (renders via the `react-native-svg` already present). Replace `FauxQR` with a real `QRCode` encoding `trip.inviteCode`, and replace the fake pending row with a list built from the `members` the screen already fetches via `api.trips.get`.

**Tech Stack:** React Native, Expo Router, Convex, `react-native-qrcode-svg` + `react-native-svg`, TypeScript, Jest (jest-expo).

---

## File Structure

- Modify: `package.json` / `package-lock.json` — add `react-native-qrcode-svg`.
- Modify: `src/app/trip/[id]/invite.tsx` — real QR + real roster + updated caption; delete `FauxQR` and its now-unused imports.

Testing note: no React Native testing library is installed, and the QR value is a trivial passthrough (`trip.inviteCode`). There is no pure logic to unit-test here; verification is `npm install` success + `npx tsc --noEmit` + `npm run lint` + `npm test` (existing suites stay green) + manual in-app check. Do not invent tests requiring uninstalled tooling.

---

## Task 1: Add the QR dependency

**Files:**
- Modify: `package.json`, `package-lock.json`

- [ ] **Step 1: Install**

Run: `npm install react-native-qrcode-svg`
Expected: installs successfully; `react-native-qrcode-svg` appears in
`package.json` dependencies. (`react-native-svg`, its peer, is already present.)

- [ ] **Step 2: Sanity-check the import resolves**

Run: `npx tsc --noEmit`
Expected: zero errors. (No source uses the package yet; this just confirms the
install didn't break types.)

If the install fails or types are badly broken due to RN 0.85 / React 19
incompatibility, STOP and report BLOCKED with the error — the fallback is the
`qrcode-svg` pure-JS generator, which changes the approach and needs controller
input.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "build: add react-native-qrcode-svg"
```

---

## Task 2: Real QR + real roster in invite.tsx

**Files:**
- Modify: `src/app/trip/[id]/invite.tsx` (full-file replacement)

- [ ] **Step 1: Replace the file contents**

Replace the ENTIRE contents of `src/app/trip/[id]/invite.tsx` with:

```tsx
import { Pressable, Share, View } from 'react-native';
import { Copy, ChevronLeft } from 'lucide-react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useQuery } from 'convex/react';
import QRCode from 'react-native-qrcode-svg';

import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { AppText } from '@/components/ui/Text';
import { api, type Id } from '@/lib/api';
import { useColors, useTheme } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

export default function Invite() {
  const colors = useColors();
  const { isDark } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id as Id<'trips'>;
  const data = useQuery(api.trips.get, { tripId });

  if (data === undefined) {
    return (
      <Screen scroll={false}>
        <Header title="Invite" />
        <AppText variant="body" tone="muted" center style={{ marginTop: 40 }}>
          Loading…
        </AppText>
      </Screen>
    );
  }

  const shortName = data.trip.name.split(/[,\s]/)[0]; // "Lisbon, slowly" → "Lisbon"
  const slug = data.trip.inviteCode.toLowerCase();
  const link = `tide.app/j/${slug}`;
  const fg = isDark ? '#ECEAE2' : '#2B2E36';

  return (
    <Screen scroll={false}>
      <Header title={`Invite to ${shortName}`} />

      <AppText variant="bodySm" tone="muted" center style={{ marginTop: 14, marginBottom: 26, paddingHorizontal: 24 }}>
        Scan or share the code to bring someone into the trip.
      </AppText>

      {/* QR card */}
      <View style={{ alignItems: 'center', marginBottom: 26 }}>
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: radius.sheet,
            padding: 22,
            shadowColor: colors.shadowColor,
            shadowOffset: { width: 0, height: 18 },
            shadowOpacity: 1,
            shadowRadius: 30,
            elevation: 8,
          }}
        >
          <QRCode value={data.trip.inviteCode} size={200} ecl="H" color={fg} backgroundColor={colors.card} />
        </View>
      </View>

      {/* Link row + Copy */}
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 14 }}>
        <AppText style={{ flex: 1, fontFamily: fonts.ui, fontSize: 15, color: colors.ink }} numberOfLines={1}>
          {link}
        </AppText>
        <Pressable
          onPress={() => Share.share({ message: `Join my Tide trip: https://${link}` })}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.duskBg, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 14 }}
        >
          <Copy size={15} color={colors.dusk} />
          <AppText variant="label" weight={700} style={{ color: colors.dusk }}>
            Copy
          </AppText>
        </Pressable>
      </Card>

      {/* Share targets */}
      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 18 }}>
        {['Messages', 'WhatsApp', 'More'].map((t) => (
          <Pressable
            key={t}
            onPress={() => Share.share({ message: `Join my Tide trip: https://${link}` })}
            style={{ flex: 1, alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: radius.input, paddingVertical: 15 }}
          >
            <AppText variant="bodySm" weight={600}>
              {t}
            </AppText>
          </Pressable>
        ))}
      </View>

      {/* Who's in */}
      <AppText
        variant="label"
        tone="muted"
        weight={700}
        style={{ letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 12 }}
      >
        {data.members.length} in this trip
      </AppText>
      <View style={{ gap: 12 }}>
        {data.members.map((m) => (
          <View key={m.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar
              initials={m.initials}
              color={m.avatarColor}
              imageUrl={m.imageUrl}
              size={38}
              treasurer={m.role === 'treasurer'}
            />
            <AppText variant="body" weight={600} style={{ flex: 1 }}>
              {m.displayName}
              {m.userId === data.currentUserId ? (
                <AppText variant="bodySm" tone="muted">
                  {'  '}(you)
                </AppText>
              ) : null}
            </AppText>
          </View>
        ))}
      </View>
    </Screen>
  );
}

function Header({ title }: { title: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
        hitSlop={12}
        style={{ width: 36, height: 36, justifyContent: 'center' }}
      >
        <ChevronLeft size={26} color={colors.muted} />
      </Pressable>
      <AppText variant="section" weight={700} style={{ flex: 1, textAlign: 'center', fontSize: 19 }}>
        {title}
      </AppText>
      {/* spacer to balance the back button so the title is truly centered */}
      <View style={{ width: 36 }} />
    </View>
  );
}
```

What changed vs the old file: removed the `FauxQR` function and its imports
(`TideMark` from `@/components/ui/Logo`, `Svg`/`Rect` from `react-native-svg`);
added `QRCode` and `Avatar` imports; moved the `isDark`/`fg` derivation into the
main component; replaced `<FauxQR />` with `<QRCode ... />`; replaced the dashed
"Jordan · invite pending" block with the real members list; updated the caption.

- [ ] **Step 2: Verify props/exports against the codebase**

Confirm by reading files (a wrong assumption crashes the screen):
- `react-native-qrcode-svg` default export is a `QRCode` component taking
  `value`, `size`, `ecl`, `color`, `backgroundColor` props. Check the package's
  types in `node_modules/react-native-qrcode-svg`.
- `Avatar` (`src/components/ui/Avatar.tsx`) accepts `initials`, `color`,
  `imageUrl`, `size`, `treasurer` — cross-check `src/app/add/contribution.tsx`
  (line ~193) which uses `treasurer={m.role === 'treasurer'}`.
- `api.trips.get` returns `data.members` (each with `userId`, `displayName`,
  `initials`, `avatarColor`, `imageUrl`, `role`) and `data.currentUserId` — read
  the `get` query in `convex/trips.ts`.
- `colors.shadowColor`, `colors.duskBg`, `colors.cardBorder`, `colors.dusk`,
  `colors.ink`, `colors.card`, `colors.muted` and `radius.sheet`/`pill`/`input`,
  `fonts.ui` all exist (the old invite.tsx already used them) — confirm none were
  removed.

If anything differs, adjust to match rather than copying blindly.

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: zero errors referencing `invite.tsx`.

- [ ] **Step 4: Lint**

Run: `npm run lint`
Expected: no NEW errors in `invite.tsx`. Confirm no "unused" errors for the
removed `FauxQR`/`TideMark`/`Svg`/`Rect` symbols (they must all be gone), and
no `react/no-unescaped-entities` errors (the new copy "Scan or share the code to
bring someone into the trip." has no apostrophes; "(you)" has none).

- [ ] **Step 5: Commit**

```bash
git add "src/app/trip/[id]/invite.tsx"
git commit -m "feat: real QR and member roster on the invite screen"
```

---

## Task 3: End-to-end verification

**Files:** none (verification).

- [ ] **Step 1: Unit suite + typecheck**

Run: `npm test` then `npx tsc --noEmit`
Expected: existing suites (settle, kitty) pass; zero type errors.

- [ ] **Step 2: Grep for removed mock content**

Run: `grep -nE "Jordan|FauxQR|invite pending|Resend" "src/app/trip/[id]/invite.tsx"`
Expected: no matches (all mock content removed).

- [ ] **Step 3: Start the app**

Run: `npx expo start` (open iOS or web). Requires Convex + Clerk configured.

- [ ] **Step 4: Verify QR + roster**

Open a trip → Invite. Confirm: a real (scannable) QR renders; scanning it with a
phone camera yields the invite code string. The roster lists the trip's actual
members with avatars, the treasurer marked, and "(you)" next to the current user.
No "Jordan" appears.

- [ ] **Step 5: Final commit (only if verification required fixes)**

```bash
git add -A
git commit -m "fix: invite UI verification adjustments"
```

(Skip if nothing changed.)

---

## Self-Review

**Spec coverage:**
- Add `react-native-qrcode-svg` → Task 1. ✓
- Real QR encoding `trip.inviteCode`, ECL "H", `fg`/card colors, no logo → Task 2. ✓
- Delete `FauxQR` + unused imports → Task 2 (full replacement). ✓
- Real roster from `data.members` with "(you)" + treasurer marks, header count →
  Task 2. ✓
- Remove "Jordan · pending"/Resend → Task 2 (+ Task 3 grep guard). ✓
- Updated caption (no false "pending until they accept") → Task 2. ✓
- Keep link row + share buttons + loading branch → Task 2 (unchanged). ✓
- Out-of-scope (pending tracking, deep links, clipboard Copy fix, QR logo) → not
  touched. ✓

**Placeholder scan:** No TBD/TODO; all code complete.

**Type consistency:** `QRCode` props (`value`/`size`/`ecl`/`color`/`backgroundColor`)
consistent between spec and Task 2. `Avatar` prop set matches
`contribution.tsx`. `data.members`/`data.currentUserId` field names match the
`trips.get` return shape.
