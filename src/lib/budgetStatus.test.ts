import { MAX_AMOUNT_MINOR } from '@/constants/limits';

import {
  budgetFigures,
  budgetProgress,
  budgetStatus,
  formatBudgetRemaining,
  formatBudgetRemainingForSpeech,
  percentUsed,
  remainingMinor,
  warningThreshold,
  type BudgetStatus,
} from './budgetStatus';

/** Budget status and figures (DATABASE_DESIGN.md §6.4, FR-BUD-05/06, D-44, D-80). */

describe('budgetStatus', () => {
  it.each([
    [639900, 'onTrack'],
    [640000, 'warning'],
    [799900, 'warning'],
    [800000, 'limitReached'],
    [800100, 'overBudget'],
  ])('Food: Rs %p paisa of Rs 8,000 → %s (TC-BUD-04)', (spent, expected) => {
    expect(budgetStatus(spent, 800000)).toBe(expected);
  });

  it('is on track with nothing spent', () => {
    expect(budgetStatus(0, 800000)).toBe('onTrack');
  });

  // 79 %, 80 %, 99 %, 100 %, 101 % of limits divisible by 100 (exact percentages).
  it.each([100, 10000, 2000000, 9999999900])('the five boundaries of a %p paisa limit', (limit) => {
    const at = (percent: number) => (limit / 100) * percent;
    expect([79, 80, 99, 100, 101].map((percent) => budgetStatus(at(percent), limit))).toEqual<
      BudgetStatus[]
    >(['onTrack', 'warning', 'warning', 'limitReached', 'overBudget']);
  });

  it.each([
    // [limit, last on-track spent, first warning spent]
    [999, 799, 800], // 80 % = 799.2 → 800 is the first amount ≥ 80 %
    [5, 3, 4], // 80 % = 4 exactly
    [7, 5, 6], // 80 % = 5.6
  ])('limit %p: %p is on track, %p is a warning', (limit, onTrack, warning) => {
    expect(warningThreshold(limit)).toBe(warning);
    expect(budgetStatus(onTrack, limit)).toBe('onTrack');
    expect(budgetStatus(warning, limit)).toBe('warning');
  });

  it('goes from on track straight to limit reached when 80 % rounds up to the limit', () => {
    // Limit 3 paisa: 80 % = 2.4, so the first amount ≥ 80 % is the limit itself.
    expect([0, 1, 2, 3, 4].map((spent) => budgetStatus(spent, 3))).toEqual<BudgetStatus[]>([
      'onTrack',
      'onTrack',
      'onTrack',
      'limitReached',
      'overBudget',
    ]);
    expect([0, 1, 2].map((spent) => budgetStatus(spent, 1))).toEqual<BudgetStatus[]>([
      'onTrack',
      'limitReached',
      'overBudget',
    ]);
  });

  it('matches the exact rule "spent ≥ 80 % of limit" for every limit up to Rs 20 (§6.4)', () => {
    const exact = (spent: number, limit: number): BudgetStatus => {
      if (spent > limit) return 'overBudget';
      if (spent === limit) return 'limitReached';
      return BigInt(spent) * 5n >= BigInt(limit) * 4n ? 'warning' : 'onTrack';
    };
    const mismatches: string[] = [];
    for (let limit = 1; limit <= 2000; limit += 1) {
      for (let spent = 0; spent <= limit + 2; spent += 1) {
        if (budgetStatus(spent, limit) !== exact(spent, limit))
          mismatches.push(`${spent}/${limit}`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  it('handles the largest limit and a spent total above it', () => {
    expect(budgetStatus(Number.MAX_SAFE_INTEGER, MAX_AMOUNT_MINOR)).toBe('overBudget');
    expect(budgetStatus(MAX_AMOUNT_MINOR - 1, MAX_AMOUNT_MINOR)).toBe('warning');
  });
});

describe('warningThreshold', () => {
  it('stays a safe integer at the largest limit', () => {
    const threshold = warningThreshold(MAX_AMOUNT_MINOR);
    // 80 % of 9,999,999,999 is 7,999,999,999.2, so the first whole amount at or above it is 8e9.
    expect(threshold).toBe(8000000000);
    expect(Number.isSafeInteger(threshold)).toBe(true);
  });
});

describe('percentUsed', () => {
  it.each([
    [850000, 1000000, 85], // TC-DSH-05
    [0, 800000, 0],
    [799900, 800000, 99], // floored, not rounded up to 100
    [800000, 800000, 100],
    [900000, 800000, 112], // not capped
    [1, 3, 33],
  ])('%p of %p → %p %', (spent, limit, expected) => {
    expect(percentUsed(spent, limit)).toBe(expected);
  });

  it('is exact when spent × 100 exceeds the safe integer range', () => {
    expect(percentUsed(Number.MAX_SAFE_INTEGER, 7)).toBe(
      Number((BigInt(Number.MAX_SAFE_INTEGER) * 100n) / 7n),
    );
  });
});

describe('remainingMinor', () => {
  it.each([
    [600000, 800000, 200000],
    [800000, 800000, 0],
    [900000, 800000, -100000], // TC-BUD-05: Rs 1,000 over
  ])('%p of %p → %p', (spent, limit, expected) => {
    expect(remainingMinor(spent, limit)).toBe(expected);
  });
});

describe('budgetProgress', () => {
  it.each([
    [0, 800000, 0],
    [200000, 800000, 0.25],
    [800000, 800000, 1],
    [900000, 800000, 1],
  ])('%p of %p → %p', (spent, limit, expected) => {
    expect(budgetProgress(spent, limit)).toBe(expected);
  });
});

describe('invalid input (programming errors)', () => {
  const helpers = [budgetStatus, percentUsed, remainingMinor, budgetProgress];

  it.each([0, -1, 12.5, MAX_AMOUNT_MINOR + 1, Number.NaN])('rejects the limit %p', (limit) => {
    for (const helper of helpers) expect(() => helper(100, limit)).toThrow(RangeError);
    expect(() => warningThreshold(limit)).toThrow(RangeError);
  });

  it.each([-1, 0.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN])('rejects spent %p', (spent) => {
    for (const helper of helpers) expect(() => helper(spent, 800000)).toThrow(RangeError);
  });
});

describe('formatBudgetRemaining', () => {
  it.each([
    [825000, 'Rs 8,250 remaining', '8,250 rupees remaining'],
    [0, 'Rs 0 remaining', '0 rupees remaining'],
    [-100000, 'Rs 1,000 over', '1,000 rupees over'], // TC-BUD-05
    [-50, 'Rs 0.50 over', '0.50 rupees over'],
  ])('%p → %p', (remaining, text, speech) => {
    expect(formatBudgetRemaining(remaining)).toBe(text);
    expect(formatBudgetRemainingForSpeech(remaining)).toBe(speech);
  });
});

describe('budgetFigures (D-84)', () => {
  it.each([
    [
      200000,
      800000,
      { remainingMinor: 600000, percentUsed: 25, progress: 0.25, status: 'onTrack' },
    ],
    [
      850000,
      1000000,
      { remainingMinor: 150000, percentUsed: 85, progress: 0.85, status: 'warning' },
    ],
    [
      900000,
      800000,
      { remainingMinor: -100000, percentUsed: 112, progress: 1, status: 'overBudget' },
    ],
  ])('%p of %p', (spent, limit, expected) => {
    expect(budgetFigures(spent, limit)).toEqual({
      limitMinor: limit,
      spentMinor: spent,
      ...expected,
    });
  });

  it('rejects an invalid limit like the other helpers', () => {
    expect(() => budgetFigures(100, 0)).toThrow(RangeError);
  });
});
