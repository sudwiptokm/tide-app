# Tide — shared-trip expense app

Calming, mindfulness-themed expense-splitting for small friend groups. One member is the
**treasurer**; everyone contributes to a shared **kitty**; expenses are logged with split
rules; a gentle **Settle Up** flow makes everyone even. Built per the design handoff in
`../Tide_ Shared trip expenses/design_handoff_tide_app/`.

## Stack
- Expo (managed) SDK 56 + TypeScript
- expo-router (file-based nav) · Reanimated 4 · react-native-svg
- Figtree (UI) + Fraunces (display / money) via @expo-google-fonts
- lucide-react-native icons · theme context driven by `useColorScheme()`

## Run
```bash
npm install
npm run ios      # or: npm run android / npm run web
```

## Architecture
```
src/
  app/                     # routes (expo-router)
    index.tsx              # Splash (ripple bloom)
    onboarding.tsx         # 4-screen carousel
    (auth)/                # login, signup, verify, reset flow
    (tabs)/                # Home · Activity · [＋] · Insights · Profile(Settings)
    add/                   # ＋ modal: chooser, expense, contribution
    trip/[id]/             # dashboard, members, member/[uid], balances,
                           #   settle, record-payment, settle-complete, receipts,
                           #   recap, invite
    trip/create.tsx        # multi-step create
    trip/join.tsx          # join via code
    expense/[id].tsx       # expense detail
    settings/              # edit-profile, notifications
  theme/                   # tokens.ts (design tokens) + ThemeProvider (light/dark/auto,
                           #   reduce-motion, currency)
  data/                    # types, sampleData (Lisbon fixture), store (context)
  lib/                     # settle.ts (pure algorithm), derive.ts, format.ts
  components/ui/           # Screen, Card, Button, Input, Avatar, MoneyChip, KittyRing,
                           #   Logo, Segmented, Row, BarChart, CenteredState, BackButton
  hooks/                   # use-count-up, use-color-scheme
```

## Design fidelity notes
- **Money framing:** sage `#4F7E63` = "to receive back", terracotta `#B0623C` = "to chip in",
  neutral = "all even". Never red.
- **Fonts:** Fraunces for display headings + **all money figures**; Figtree for everything else.
- **Count-up:** hero money figures ease 0 → value over 1.9s easeOutCubic; jumps to final value
  when reduce-motion is on (`src/hooks/use-count-up.ts`).
- **Reduce motion:** Settings toggle + system setting both pause ambient animation.
- **Settle-up** (`src/lib/settle.ts`): kitty-routed minimal plan — one transfer per nonzero
  member (debtors → kitty, kitty → creditors). Pure & unit-tested
  (`src/lib/__tests__/settle.test.ts`). A reference peer-to-peer greedy is also included.
- The HTML design canvas's phone "shell" is mock chrome — these are real full-screen views.

## Seed data
`src/data/sampleData.ts` mirrors `sample-data.json` (the "Lisbon, slowly" trip). The viewing
user is Mara, the treasurer. State is in-memory (React context) — swap `store.tsx` for Supabase
or Firebase to make the kitty truly shared.
