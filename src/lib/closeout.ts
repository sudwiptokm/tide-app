/**
 * Pure close-out math — kitty-first, UI/DB independent.
 *
 * Given each member's net (contributed − share − payouts) at the freeze moment
 * and the real cash in the pot, pay creditors (net > 0) pro-rata by claim from
 * the available cash, then record the unmet remainder as debtor→creditor dues.
 */
export type MemberNet = { userId: string; net: number };
export type CloseoutPayout = { userId: string; amount: number };
export type CloseoutDue = { debtor: string; creditor: string; amount: number };
export type CloseoutResult = { payouts: CloseoutPayout[]; dues: CloseoutDue[] };

const EPS = 0.005;
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeCloseout(members: MemberNet[], potCash: number): CloseoutResult {
  const creditors = members
    .filter((m) => m.net > EPS)
    .map((m) => ({ userId: m.userId, net: round2(m.net) }))
    .sort((a, b) => b.net - a.net);
  const debtors = members
    .filter((m) => m.net < -EPS)
    .map((m) => ({ userId: m.userId, owe: round2(-m.net) }))
    .sort((a, b) => b.owe - a.owe);

  const totalClaim = round2(creditors.reduce((s, c) => s + c.net, 0));
  const cash = Math.max(0, round2(Math.min(potCash, totalClaim)));

  const payouts: CloseoutPayout[] = [];
  const paidByUser: Record<string, number> = {};
  if (totalClaim > EPS && cash > EPS) {
    creditors.forEach((c, i) => {
      let amount: number;
      if (i === 0) {
        // largest claim absorbs the remainder so Σ payouts === cash exactly
        amount = round2(cash - creditorsRemainder(creditors, cash, totalClaim));
      } else {
        amount = round2((c.net * cash) / totalClaim);
      }
      if (amount > EPS) {
        payouts.push({ userId: c.userId, amount });
        paidByUser[c.userId] = amount;
      }
    });
  }

  const remaining = creditors
    .map((c) => ({ userId: c.userId, left: round2(c.net - (paidByUser[c.userId] ?? 0)) }))
    .filter((c) => c.left > EPS);

  const dues: CloseoutDue[] = [];
  let ci = 0;
  for (const d of debtors) {
    let owe = d.owe;
    while (owe > EPS && ci < remaining.length) {
      const c = remaining[ci];
      const amount = round2(Math.min(owe, c.left));
      dues.push({ debtor: d.userId, creditor: c.userId, amount });
      owe = round2(owe - amount);
      c.left = round2(c.left - amount);
      if (c.left <= EPS) ci++;
    }
  }
  return { payouts, dues };
}

/** Sum of pro-rata payouts for all creditors except the largest (index 0). */
function creditorsRemainder(
  creditors: { userId: string; net: number }[],
  cash: number,
  totalClaim: number,
): number {
  let sum = 0;
  for (let i = 1; i < creditors.length; i++) {
    sum = round2(sum + round2((creditors[i].net * cash) / totalClaim));
  }
  return sum;
}
