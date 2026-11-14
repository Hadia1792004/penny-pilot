import { MAX_AMOUNT_MINOR } from './limits';
import {
  SAMPLE_TRANSACTIONS,
  sampleCategory,
  sampleCategoryShares,
  sampleTotals,
} from './sampleData';

describe('sample transactions', () => {
  it('use valid integer paisa amounts and default categories of the same type', () => {
    for (const transaction of SAMPLE_TRANSACTIONS) {
      expect(Number.isSafeInteger(transaction.amountMinor)).toBe(true);
      expect(transaction.amountMinor).toBeGreaterThan(0);
      expect(transaction.amountMinor).toBeLessThanOrEqual(MAX_AMOUNT_MINOR);
      expect(sampleCategory(transaction.categoryName).type).toBe(transaction.type);
    }
  });

  it('have unique ids', () => {
    const ids = SAMPLE_TRANSACTIONS.map((transaction) => transaction.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('total Rs 62,000 income and Rs 11,750 expenses', () => {
    expect(sampleTotals(SAMPLE_TRANSACTIONS)).toEqual({
      incomeMinor: 6200000,
      expenseMinor: 1175000,
      netMinor: 5025000,
      count: 8,
    });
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
