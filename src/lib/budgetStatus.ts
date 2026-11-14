/**
 * Budget figures on integer paisa (DATABASE_DESIGN.md §6.4, §6.5; FR-BUD-05/06; D-44, D-80).
 * The monthly spent total is not bounded by a single maximum, so it is never multiplied: the
 * status compares it with a threshold derived from the bounded limit, and the percentage uses
 * `mulDiv`. Pure functions only.
 */
import { MAX_AMOUNT_MINOR } from '@/constants/limits';

import { formatMinor, formatMinorForSpeech, mulDiv } from './money';

/** FR-BUD-06: On track · Warning (≥ 80 %) · Limit reached (= 100 %) · Over budget (> 100 %). */
export type BudgetStatus = 'onTrack' | 'warning' | 'limitReached' | 'overBudget';

function checkLimit(limitMinor: number): void {
  if (!Number.isInteger(limitMinor) || limitMinor < 1 || limitMinor > MAX_AMOUNT_MINOR) {
    throw new RangeError(
      `A budget limit must be 1 to ${MAX_AMOUNT_MINOR} paisa, got ${limitMinor}.`,
    );
  }
}

function checkAmounts(spentMinor: number, limitMinor: number): void {
  checkLimit(limitMinor);
  if (!Number.isSafeInteger(spentMinor) || spentMinor < 0) {
    throw new RangeError(`Spent must be a safe integer ≥ 0, got ${spentMinor}.`);
  }
}

/**
 * The smallest whole-paisa amount that is at least 80 % of the limit: `floor((4 × limit + 4) / 5)`
 * (§6.4). `4 × limit + 4` is at most 39,999,999,996, far inside the safe range.
 */
export function warningThreshold(limitMinor: number): number {
  checkLimit(limitMinor);
  return Math.floor((4 * limitMinor + 4) / 5);
}

/** The status of `spentMinor` against `limitMinor` (§6.4 table, TC-BUD-04). */
export function budgetStatus(spentMinor: number, limitMinor: number): BudgetStatus {
  checkAmounts(spentMinor, limitMinor);
  if (spentMinor > limitMinor) return 'overBudget';
  if (spentMinor === limitMinor) return 'limitReached';
  if (spentMinor >= warningThreshold(limitMinor)) return 'warning';
  return 'onTrack';
}

/**
 * Display percentage `floor(spent × 100 / limit)` (§6.4): Rs 8,500 of Rs 10,000 → 85. Floored,
 * so it reads 100 only at the limit; not capped, so Rs 9,000 of Rs 8,000 → 112.
 */
export function percentUsed(spentMinor: number, limitMinor: number): number {
  checkAmounts(spentMinor, limitMinor);
  return mulDiv(spentMinor, 100, limitMinor);
}

/** `limit − spent` (§6.4); negative is the amount over budget (TC-BUD-05: −100000 = Rs 1,000 over). */
export function remainingMinor(spentMinor: number, limitMinor: number): number {
  checkAmounts(spentMinor, limitMinor);
  return limitMinor - spentMinor;
}

/** Spent as a fraction of the limit, capped at 1 — for the progress bar only, never stored. */
export function budgetProgress(spentMinor: number, limitMinor: number): number {
  checkAmounts(spentMinor, limitMinor);
  return spentMinor >= limitMinor ? 1 : spentMinor / limitMinor;
}

/** "Rs 8,250 remaining", or "Rs 1,000 over" when `remainingMinor` is negative (§5.6, TC-BUD-05). */
export function formatBudgetRemaining(remainingMinor: number): string {
  return remainingMinor < 0
    ? `${formatMinor(-remainingMinor)} over`
    : `${formatMinor(remainingMinor)} remaining`;
}

/** The same for TalkBack: "8,250 rupees remaining" or "1,000 rupees over". */
export function formatBudgetRemainingForSpeech(remainingMinor: number): string {
  return remainingMinor < 0
    ? `${formatMinorForSpeech(-remainingMinor)} over`
    : `${formatMinorForSpeech(remainingMinor)} remaining`;
}

/** Figures for one budget in one month (FR-BUD-05/06, FR-DSH-04). */
export type BudgetFigures = {
  limitMinor: number;
  spentMinor: number;
  /** Negative = over budget by that much. */
  remainingMinor: number;
  percentUsed: number;
  /** 0 … 1, for the progress bar. */
  progress: number;
  status: BudgetStatus;
};

/** Every figure of a budget from its spent amount and limit (D-84). */
export function budgetFigures(spentMinor: number, limitMinor: number): BudgetFigures {
  return {
    limitMinor,
    spentMinor,
    remainingMinor: remainingMinor(spentMinor, limitMinor),
    percentUsed: percentUsed(spentMinor, limitMinor),
    progress: budgetProgress(spentMinor, limitMinor),
    status: budgetStatus(spentMinor, limitMinor),
  };
}
