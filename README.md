# Tide — shared-trip expense app

Calming, mindfulness-themed expense-splitting for small friend groups. One member is the
**treasurer**; everyone contributes to a shared **kitty**; expenses are logged against it with
split rules; a gentle **close-out** flow settles everyone up. State is a real shared backend
(Convex) behind Clerk auth, so the kitty is live across every member's device.

## Stack

- Expo (managed) **SDK 56** + TypeScript · React 19 · React Native 0.85
- **expo-router** (file-based nav) · Reanimated 4 · react-native-svg
- **Convex** — reactive backend (queries/mutations, live sync, file storage for receipts)
- **Clerk** (`@clerk/clerk-expo`) — auth, wired to Convex via `ConvexProviderWithClerk`
- Figtree (UI) + Fraunces (display / money) via `@expo-google-fonts`
- lucide-react-native icons · theme context driven by `useColorScheme()`

## Setup

```bash
npm install

# 1. Convex — creates a dev deployment, writes CONVEX_* + EXPO_PUBLIC_CONVEX_URL to .env.local
npx convex dev

# 2. Clerk — copy the publishable key into .env.local (see .env.example)
#    EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_xxx

# 3. Run
npm run ios       # or: npm run android / npm run web
```

`npx convex dev` must run at least once (keep it running in dev) so the `convex/_generated`
API — imported via `src/lib/api.ts` — exists. `.env.example` lists every var.

### Scripts

`npm start` · `npm run ios|android|web` · `npm run lint` · `npm test` (jest-expo)

## Architecture

```
convex/                    # backend — one file per domain
  schema.ts                # tables: users, trips, memberships, expenses,
                           #   contributions, payouts, dues, transfers, activity
  trips.ts users.ts        # trip CRUD, invite codes, membership, profiles
  expenses.ts contributions.ts payouts.ts
  history.ts activity.ts notifications.ts
  seed.ts                  # Lisbon fixture seeder
  lib/                     # ledger.ts, closeout.ts, money.ts (server-side math)

src/
  app/                     # routes (expo-router)
    _layout.tsx            # Clerk + Convex providers, fonts, theme
    index.tsx              # Splash (ripple bloom) → auth gate
    onboarding.tsx         # 4-screen carousel
    (auth)/                # login, signup, verify, password reset flow
    (tabs)/                # Home · Activity · [＋] · Insights · Profile
    add/                   # ＋ modal: chooser, expense, contribution
    trips.tsx              # trip list
    trip/create.tsx        # multi-step create
    trip/join.tsx          # join via invite code (deep-link target)
    trip/[id]/             # dashboard, members, member/[uid], balances, ledger,
                           #   edit-kitty, cash-out, close, dues, history,
                           #   receipts, recap, invite
    expense/[id].tsx       # expense detail
    settings/              # edit-profile, notifications, guide
    legal/                 # privacy, terms
    +native-intent.ts      # deep-link routing (see docs/deep-linking.md)
  theme/                   # tokens.ts + ThemeProvider (light/dark/auto, reduce-motion, currency)
  data/                    # types.ts, sampleData.ts (Lisbon fixture)
  lib/                     # settle.ts, kitty.ts, closeout.ts, derive.ts, ledger,
                           #   format.ts, guide.ts, deeplink.ts, convex.ts, api.ts
  components/ui/           # Screen, Card, Button, Input, Avatar, MoneyChip, KittyRing,
                           #   Logo, Segmented, Row, BarChart, Text, Breathe,
                           #   GuideBanner, GuideScene, LegalDoc, CenteredState, BackButton
  hooks/                   # use-count-up, use-color-scheme
```

Screens are thin: they call Convex `useQuery`/`useMutation` against the generated `api`
(re-exported from `src/lib/api.ts`). Pure math (splits, kitty, close-out, ledger) lives in
`src/lib` and is mirrored server-side in `convex/lib`; both are unit-tested (`src/lib/__tests__`).

## Money model

- **Kitty** — the shared pot. Contributions flow **in**; **payouts** flow **out**
  (`kind`: `withdrawal` mid-trip, `closeout` share at close, `due_settle` post-close claim).
- **Expenses** carry a `splitType` (`equal` | `custom` | `shares`) and per-member `shares`.
- **Close-out** — when the trip closes, `convex/lib/closeout.ts` computes each member's net.
  If pot cash covers all creditor claims, everyone is paid out directly. Otherwise it freezes
  **dues** (IOUs): `debtorPaid` (paid into pot) and `creditorClaimed` (pulled from pot) flip
  independently; a due is fully settled only when both are true — settlement routes through
  the kitty, never peer-to-peer.
- **Settle plan** (`src/lib/settle.ts`) — kitty-routed minimal transfers: one per nonzero
  member (debtors → kitty, kitty → creditors). Pure & unit-tested. A reference peer-to-peer
  greedy is also included.

## Design fidelity notes

- **Money framing:** sage `#4F7E63` = "to receive back", terracotta `#B0623C` = "to chip in",
  neutral = "all even". Never red.
- **Fonts:** Fraunces for display headings + **all money figures**; Figtree for everything else.
- **Count-up:** hero money figures ease 0 → value over 1.9s easeOutCubic; jumps to final value
  when reduce-motion is on (`src/hooks/use-count-up.ts`).
- **Reduce motion:** Settings toggle + system setting both pause ambient animation.
- The in-app **guide** (`src/lib/guide.ts`, `GuideBanner`/`GuideScene`, `settings/guide.tsx`)
  onboards members to the kitty model; dismissal is stored per-user in Convex.

## Deep linking

Invite links open the app on the Join screen with the code prefilled. `src/app/+native-intent.ts`
→ `mapInvitePath` (`src/lib/deeplink.ts`) rewrites `.../j/CODE` → `/trip/join?code=CODE`.
Custom-scheme links (`tideapp://j/CODE`) work whenever installed; Universal Links / App Links
for `tide.app` are declared in `app.json` but inert until the domain serves the association
files. Full setup in `docs/deep-linking.md`.

## Builds

EAS profiles in `eas.json`: **beta** (internal store track) and **production**, both with the
Convex + Clerk env baked in. Bundle id / package: `app.tide.skm`.

```bash
eas build --profile beta --platform ios      # or android
```

## Seed data

`convex/seed.ts` seeds the "Lisbon, slowly" trip. `src/data/sampleData.ts` mirrors it for
local rendering. `src/data/types.ts` is the shared shape that `convex/schema.ts` follows.
