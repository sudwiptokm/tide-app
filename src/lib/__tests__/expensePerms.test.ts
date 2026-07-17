import { canEditExpense } from '../expensePerms';

describe('canEditExpense', () => {
  it('allows the payer', () => {
    expect(canEditExpense('u1', 'u1', 'u9')).toBe(true);
  });

  it('allows the treasurer', () => {
    expect(canEditExpense('u2', 'u1', 'u2')).toBe(true);
  });

  it('denies an unrelated member', () => {
    expect(canEditExpense('u3', 'u1', 'u2')).toBe(false);
  });

  it('denies when there is no current user', () => {
    expect(canEditExpense(undefined, 'u1', 'u2')).toBe(false);
  });

  it('allows the treasurer editing someone else’s expense', () => {
    expect(canEditExpense('u2', 'u1', 'u2')).toBe(true);
  });

  it('denies when treasurer is unknown and user is not the payer', () => {
    expect(canEditExpense('u3', 'u1', undefined)).toBe(false);
  });
});
