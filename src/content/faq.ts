export type FaqItem = { q: string; a: string[] };

export const FAQ: FaqItem[] = [
  {
    q: 'How does the shared kitty work?',
    a: [
      'Everyone chips in up front into one shared pool. The treasurer holds it, and every expense is logged against it — so the group’s money lives in one place.',
    ],
  },
  {
    q: 'Who is the treasurer?',
    a: [
      'Whoever created the trip. They hold the pooled cash, and they’re the one who closes the trip and pays everyone out at the end.',
    ],
  },
  {
    q: 'How do I add money to the kitty?',
    a: ['Open the trip and tap Contribute, then enter your amount. Tide tracks every contribution as it lands.'],
  },
  {
    q: 'How are expenses split?',
    a: [
      'When you log an expense you pick how to split it: equally, by custom amounts, or by shares. Tide divides the cost across the group accordingly.',
    ],
  },
  {
    q: 'I logged an expense wrong — can I fix it?',
    a: [
      'Right now an expense can’t be edited or removed after it’s saved, so double-check the amount and split before you log it.',
      'Need a correction? Use Contact support below and we’ll sort it out.',
    ],
  },
  {
    q: 'What happens when we settle up?',
    a: [
      'Closing the trip pays out the remaining pot to whoever over-contributed, pro-rata. Anyone who still owes gets a due to pay in later.',
    ],
  },
  {
    q: 'What are dues?',
    a: [
      'When the pot can’t cover everyone at close, Tide freezes the leftover IOUs as dues: people who owe pay in, people who are owed claim — each settles independently.',
    ],
  },
  {
    q: 'Can I take money out mid-trip?',
    a: ['Yes. Cash out records a withdrawal from the pot for a member before the trip closes.'],
  },
  {
    q: 'How do my friends join a trip?',
    a: ['Share the trip’s invite code. They enter it to join — no accounts to chase.'],
  },
  {
    q: 'How do I delete my account?',
    a: ['Go to Profile → Delete account. Your personal data is removed or anonymised.'],
  },
];
