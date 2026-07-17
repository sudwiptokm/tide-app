# Help & FAQ — design

**Date:** 2026-07-17
**Goal:** Retention / reduced confusion. Give users an in-app answer to the common
"how does X work / what happens when Y" questions, plus a one-tap way to email support when
the FAQ doesn't cover it.

## Summary

A new **Help & FAQ** screen reached from a settings Row. It shows ~10 grounded question/answer
items in an accordion (tap to expand, one open at a time), and a "Contact support" button at the
bottom that opens the user's mail app to `sudwiptokmondal@gmail.com` with a prefilled subject and
a triage body (app version + platform). No backend — FAQ content is static data, contact is a
`mailto:` deep link.

Non-goals (YAGNI): in-app ticket form, chatbot, FAQ search/filter, per-question deep links,
editing FAQ from a dashboard.

## Content — `src/content/faq.ts` (new)

Content-as-data, mirroring `src/content/legal.ts`:

```ts
export type FaqItem = { q: string; a: string[] }; // a = one or more paragraphs
export const FAQ: FaqItem[];
```

The ~10 items, grounded in verified app behavior (do NOT claim features that don't exist):

1. **How does the shared kitty work?** — Everyone chips in up front into one shared pool. The
   treasurer holds it, and every expense is logged against it so the group's money lives in one
   place.
2. **Who is the treasurer?** — Whoever created the trip. They hold the pooled cash, and they're
   the one who closes the trip and pays everyone out at the end.
3. **How do I add money to the kitty?** — Open the trip and tap **Contribute**, then enter your
   amount. Tide tracks every contribution as it lands.
4. **How are expenses split?** — When you log an expense you pick how to split it: **equally**,
   by **custom amounts**, or by **shares**. Tide divides the cost across the group accordingly.
5. **I logged an expense wrong — can I fix it?** — Right now an expense can't be edited or
   removed after it's saved, so double-check the amount and split before you log it. Need a
   correction? Use **Contact support** below and we'll sort it. *(Honest: no edit/delete
   mutation exists yet — see Verification Notes.)*
6. **What happens when we settle up?** — Closing the trip pays out the remaining pot to whoever
   over-contributed, pro-rata. Anyone who still owes gets a **due** to pay in later.
7. **What are dues?** — When the pot can't cover everyone at close, Tide freezes the leftover
   IOUs as dues: people who owe pay in, people who are owed claim — each settles independently.
8. **Can I take money out mid-trip?** — Yes. **Cash out** records a withdrawal from the pot for a
   member before the trip closes.
9. **How do my friends join a trip?** — Share the trip's invite code. They enter it to join —
   no accounts to chase.
10. **How do I delete my account?** — Go to **Profile → Delete account**. Your personal data is
    removed or anonymised.

Answers stay short (1–2 sentences). Copy tone matches the calm, plain voice of `guide.tsx`.

## Accordion — `src/components/ui/Accordion.tsx` (new)

Reusable, controlled:

```ts
type Props = {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode; // the answer body
};
```

- Header: a `Pressable` row with the question (`AppText`) and a chevron (`ChevronDown` from
  lucide) that rotates 180° when open.
- Body: rendered only when `open`; the whole card animates via Reanimated `LinearTransition`
  (same approach as the next-step card) so expand/collapse and the chevron rotation are smooth.
- Presentation: wrapped in the existing `Card` look for consistency. One responsibility: show a
  titled, toggleable disclosure. It does NOT own open-state — the screen does (so only one is
  open at a time).

## Screen — `src/app/settings/faq.tsx` (new)

- `Screen` + `BackButton`, title "Help & FAQ" (match `guide.tsx` header style).
- `const [openIndex, setOpenIndex] = useState<number | null>(null)`.
- Maps `FAQ` → `<Accordion open={openIndex === i} onToggle={() => setOpenIndex(openIndex === i ? null : i)}>`
  with each answer's paragraphs as `AppText` bodies.
- Bottom: an "Still stuck?" line + a **Contact support** `Button` →
  `Linking.openURL(buildSupportMailto())` (from `react-native` Linking). Wrap in try/catch; if it
  can't open (no mail app), no crash — the button just does nothing (acceptable; rare).

## Mailto helper — `src/lib/support.ts` (new) + test

```ts
export function buildSupportMailto(opts: { version?: string; platform: string }): string;
```

Returns `mailto:sudwiptokmondal@gmail.com?subject=<encoded>&body=<encoded>` where the body is
prefilled with `App version: <v>` and `Platform: <os>` on their own lines (so support has triage
context) followed by a blank line for the user to type. Subject: `Tide — help`. All query values
`encodeURIComponent`-encoded.

Call site passes `version` from `Constants.expoConfig?.version` (expo-constants, already a dep)
and `platform` from `Platform.OS`.

Pure and unit-tested — this is the one testable seam.

## Settings Row — `src/app/(tabs)/profile.tsx`

Add a `Row title="Help & FAQ"` to the existing settings `Card` (the one holding Notifications /
Usage guide / Privacy / Terms), placed directly **above** "Usage guide", with
`onPress={() => router.push('/settings/faq')}` and `chevron`.

## Error handling

- Mailto open failure: caught, no-op (no mail client configured is the only realistic failure).
- All other content is static — no network, no error states.

## Testing

- `src/lib/__tests__/support.test.ts`:
  - starts with `mailto:sudwiptokmondal@gmail.com`
  - subject is present and URL-encoded
  - body contains the app version and platform, URL-encoded (e.g. spaces as `%20`)
  - omitting `version` still produces a valid string (no `undefined` in output)
- Manual: open Profile → Help & FAQ → expand/collapse questions (one open at a time, animated) →
  tap Contact support → mail composer opens to the right address with prefilled subject/body.

## Verification Notes (facts checked against the codebase)

- **No expense edit/delete exists.** `convex/expenses.ts` exposes only `list/get/…/add` — the
  "Edit expense"/"Delete" buttons in `src/app/expense/[id].tsx` are unwired stubs. FAQ item 5 is
  written to reflect this truthfully rather than promise a missing feature.
- Verified real: kitty/treasurer model, `Contribute`, split types `equal|custom|shares`,
  close-out pro-rata payout, `dues` (debtorPaid/creditorClaimed), `Cash out` withdrawal, invite
  code join, `users.deleteAccount`.

## Files touched

- `src/content/faq.ts` — new (content).
- `src/components/ui/Accordion.tsx` — new (reusable disclosure).
- `src/app/settings/faq.tsx` — new (screen).
- `src/lib/support.ts` — new (mailto builder).
- `src/lib/__tests__/support.test.ts` — new (test).
- `src/app/(tabs)/profile.tsx` — modify (add settings Row).
