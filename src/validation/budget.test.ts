import { MAX_AMOUNT_MINOR } from '@/constants/limits';

import {
  BUDGET_MESSAGES,
  budgetFormSchema,
  budgetInputSchema,
  budgetMonthSchema,
  budgetRemoveSchema,
  type BudgetScope,
} from './budget';
import { AMOUNT_MESSAGES } from './transaction';

/** Budget schemas (FR-BUD-01–04, 10; BR-06; UI_UX_AND_BRANDING.md §5.6). */

function formMessages(scope: BudgetScope, categoryId: number | null, amountText: string) {
  const result = budgetFormSchema(scope).safeParse({ categoryId, amountText });
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((issue) => [issue.path.join('.'), issue.message]));
}

describe('budgetFormSchema', () => {
  it('converts an overall budget to paisa, with no category (FR-BUD-01)', () => {
    expect(budgetFormSchema('overall').parse({ categoryId: null, amountText: '20,000' })).toEqual({
      categoryId: null,
      amountMinor: 2000000,
    });
  });

  it('ignores a category for the overall budget', () => {
    expect(budgetFormSchema('overall').parse({ categoryId: 3, amountText: '1' }).categoryId).toBe(
      null,
    );
  });

  it('converts a category budget with decimals (FR-BUD-02)', () => {
    expect(budgetFormSchema('category').parse({ categoryId: 3, amountText: '8,000.50' })).toEqual({
      categoryId: 3,
      amountMinor: 800050,
    });
  });

  it('asks for a category when adding a category budget (§5.6)', () => {
    expect(formMessages('category', null, '8,000')).toEqual({
      categoryId: BUDGET_MESSAGES.category,
    });
  });

  it.each([
    ['', AMOUNT_MESSAGES.EMPTY],
    ['0', AMOUNT_MESSAGES.ZERO],
    ['12.345', AMOUNT_MESSAGES.TOO_MANY_DECIMALS],
    ['100,000,000', AMOUNT_MESSAGES.TOO_LARGE],
    ['abc', AMOUNT_MESSAGES.INVALID],
  ])('gives the transaction message for the amount %p (FR-BUD-10, TC-BUD-12)', (text, message) => {
    expect(formMessages('overall', null, text)).toEqual({ amountText: message });
  });

  it('reports a missing category and a bad amount together', () => {
    expect(formMessages('category', null, '0')).toEqual({
      amountText: AMOUNT_MESSAGES.ZERO,
      categoryId: BUDGET_MESSAGES.category,
    });
  });
});

describe('budgetInputSchema', () => {
  it.each([
    [null, 1],
    [3, MAX_AMOUNT_MINOR],
  ])('accepts category %p with %p paisa', (categoryId, amountMinor) => {
    expect(budgetInputSchema.safeParse({ categoryId, amountMinor }).success).toBe(true);
  });

  it.each([
    [null, 0],
    [null, MAX_AMOUNT_MINOR + 1],
    [null, 12.5],
    [0, 100],
    [-1, 100],
    [1.5, 100],
  ])('rejects category %p with %p paisa', (categoryId, amountMinor) => {
    expect(budgetInputSchema.safeParse({ categoryId, amountMinor }).success).toBe(false);
  });
});

describe('budgetRemoveSchema', () => {
  it('accepts the overall budget and a category', () => {
    expect(budgetRemoveSchema.safeParse({ categoryId: null }).success).toBe(true);
    expect(budgetRemoveSchema.safeParse({ categoryId: 3 }).success).toBe(true);
  });

  it('rejects an invalid category id', () => {
    expect(budgetRemoveSchema.safeParse({ categoryId: 0 }).success).toBe(false);
  });
});

describe('budgetMonthSchema (BR-06)', () => {
  const schema = budgetMonthSchema('2026-11');

  it('accepts only the current month', () => {
    expect(schema.safeParse('2026-11').success).toBe(true);
    expect(schema.safeParse('2026-10').success).toBe(false);
    expect(schema.safeParse('2026-12').success).toBe(false);
  });

  it('rejects a badly formed month even if it equals the current-month text', () => {
    expect(budgetMonthSchema('2026-13').safeParse('2026-13').success).toBe(false);
  });

  it('uses the internal message', () => {
    const result = schema.safeParse('2026-10');
    expect(result.success ? null : result.error.issues[0]?.message).toBe(
      BUDGET_MESSAGES.notCurrentMonth,
    );
  });
});
