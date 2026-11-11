import { MAX_AMOUNT_MINOR } from './limits';
import {
  SAMPLE_CATEGORY_BUDGETS,
  SAMPLE_OVERALL_BUDGET,
  SAMPLE_TRANSACTIONS,
  sampleCategory,
  sampleCategoryShares,
  sampleSections,
  sampleTotals,
  sampleTransaction,
  type SampleBudget,
} from './sampleData';

/** Budget status by the corrected threshold formula, DATABASE_DESIGN.md §6.4 (D-44). */
function expectedStatus({ spentMinor, limitMinor }: SampleBudget) {
  const warningThreshold = Math.floor((4 * limitMinor + 4) / 5);
  if (spentMinor > limitMinor) return 'overBudget';
  if (spentMinor === limitMinor) return 'limitReached';
  if (spentMinor >= warningThreshold) return 'warning';
  return 'onTrack';
}

describe('sample transactions', () => {
  it('use valid integer paisa amounts and default categories of the same type', () => {
    for (const transaction of SAMPLE_TRANSACTIONS) {
      expect(Number.isSafeInteger(transaction.amountMinor)).toBe(true);
      expect(transaction.amountMinor).toBeGreaterThan(0);
      expect(transaction.amountMinor).toBeLessThanOrEqual(MAX_AMOUNT_MINOR);
      expect(sampleCategory(transaction.categoryName).type).toBe(transaction.type);
    }
  });

  it('have unique ids that can be looked up', () => {
    const ids = SAMPLE_TRANSACTIONS.map((transaction) => transaction.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(sampleTransaction('3')?.categoryName).toBe('Salary');
    expect(sampleTransaction('missing')).toBeUndefined();
  });

  it('total Rs 62,000 income and Rs 11,750 expenses', () => {
    expect(sampleTotals(SAMPLE_TRANSACTIONS)).toEqual({
      incomeMinor: 6200000,
      expenseMinor: 1175000,
      netMinor: 5025000,
      count: 8,
    });
  });

  it('group by date with the daily net, newest first', () => {
    expect(
      sampleSections(SAMPLE_TRANSACTIONS).map(({ title, netMinor, data }) => [
        title,
        netMinor,
        data.length,
      ]),
    ).toEqual([
      ['Today', -170000, 2],
      ['Yesterday', 4680000, 2],
      ['Mon, 9 Nov', -600000, 2],
      ['Sun, 8 Nov', 1115000, 2],
    ]);
  });

  it('rank expense categories with one-decimal shares (§6.4)', () => {
    const shares = sampleCategoryShares(SAMPLE_TRANSACTIONS);
    expect(shares.map(({ categoryName, percent }) => [categoryName, percent])).toEqual([
      ['Shopping', 38.3],
      ['Bills & Utilities', 27.2],
      ['Education', 12.8],
      ['Food & Groceries', 10.6],
      ['Healthcare', 7.2],
      ['Transportation', 3.8],
    ]);
    expect(shares.reduce((sum, share) => sum + share.amountMinor, 0)).toBe(1175000);
    expect(sampleCategoryShares([])).toEqual([]);
  });

  it('rejects an unknown category name', () => {
    expect(() => sampleCategory('Gym')).toThrow('Unknown sample category: Gym');
  });
});

describe('sample budgets', () => {
  it.each([SAMPLE_OVERALL_BUDGET, ...SAMPLE_CATEGORY_BUDGETS])(
    '$categoryName status agrees with the §6.4 thresholds',
    (budget) => {
      expect(budget.status).toBe(expectedStatus(budget));
    },
  );

  it('overall spending equals the sample expenses', () => {
    expect(SAMPLE_OVERALL_BUDGET.spentMinor).toBe(sampleTotals(SAMPLE_TRANSACTIONS).expenseMinor);
  });

  it('show every status once', () => {
    expect(SAMPLE_CATEGORY_BUDGETS.map((budget) => budget.status).sort()).toEqual([
      'limitReached',
      'onTrack',
      'overBudget',
      'warning',
    ]);
  });
});
