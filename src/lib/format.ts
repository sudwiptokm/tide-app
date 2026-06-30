import type { Currency } from '@/data/types';

/** Format a money figure with the active currency symbol. */
export function money(amount: number, currency: Currency = '£'): string {
  const neg = amount < 0;
  const abs = Math.abs(amount);
  const s = abs.toLocaleString('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${neg ? '-' : ''}${currency}${s}`;
}

/** Money without sign, for chips that carry their own +/− framing. */
export function moneyAbs(amount: number, currency: Currency = '£'): string {
  return money(Math.abs(amount), currency);
}

export function initials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}
