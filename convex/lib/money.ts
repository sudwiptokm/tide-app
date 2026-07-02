/** Round to 2 decimal places (money). Convex source of truth. */
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
