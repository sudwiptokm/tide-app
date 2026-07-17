/**
 * A user may edit/delete an expense if they paid it, or they're the trip
 * treasurer. Pure — gates the UI and is mirrored server-side in
 * convex/expenses.ts (never trust the client for enforcement).
 */
export function canEditExpense(
  currentUserId: string | undefined,
  expensePaidBy: string,
  treasurerUserId: string | undefined,
): boolean {
  if (!currentUserId) return false;
  return currentUserId === expensePaidBy || currentUserId === treasurerUserId;
}
