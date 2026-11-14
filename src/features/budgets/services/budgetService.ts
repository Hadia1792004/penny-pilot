import type { DbClient } from '@/db/client';
import {
  getCategoryLimit,
  getOverallLimit,
  listCategoryBudgets,
  upsertBudgetRecord,
} from '@/db/repositories/budgetRepository';
import { getCategoryById, listCategories } from '@/db/repositories/categoryRepository';
import {
  sumByTypeInRange,
  sumExpensesByCategoryInRange,
} from '@/db/repositories/transactionRepository';
import {
  budgetProgress,
  budgetStatus,
  percentUsed,
  remainingMinor,
  type BudgetStatus,
} from '@/lib/budgetStatus';
import { isValidMonthKey, monthKey, monthKeyRange, type MonthKey } from '@/lib/dates';
import { budgetInputSchema, budgetMonthSchema, budgetRemoveSchema } from '@/validation/budget';

/**
 * Budget business rules (APP_ARCHITECTURE.md §3.2, FR-BUD-01–10, BR-03–06, D-81). Writes go to
 * the current month only, re-validate their input with Zod and check the category inside the same
 * database transaction as the write; the triggers are the final safeguard. Figures come from
 * `src/lib/budgetStatus.ts`. No React or UI code.
 */

export type BudgetErrorCode =
  | 'INVALID_INPUT'
  | 'CATEGORY_NOT_FOUND'
  | 'BUDGET_CATEGORY_NOT_EXPENSE'
  | 'CATEGORY_ARCHIVED'
  | 'BUDGET_NOT_FOUND';

export class BudgetError extends Error {
  readonly code: BudgetErrorCode;

  constructor(code: BudgetErrorCode, detail: string) {
    super(`${code}: ${detail}`);
    this.name = 'BudgetError';
    this.code = code;
  }
}

/** The clock used by a write; tests pass fixed values. `month` is the current month (BR-06). */
export type BudgetClock = { now: string; month: MonthKey };

const systemClock = (): BudgetClock => ({
  now: new Date().toISOString(),
  month: monthKey(new Date()),
});

/** Figures for one budget in one month (FR-BUD-05/06). */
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

export type CategoryBudget = BudgetFigures & {
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  categoryArchived: boolean;
};

/** An active expense category without a budget, offered by "Add category budget" (§5.6). */
export type BudgetCategoryOption = { id: number; name: string; icon: string; color: string };

/** Everything the Budgets screen shows for one month (UI_UX_AND_BRANDING.md §5.6). */
export type BudgetMonth = {
  month: MonthKey;
  /** Only the current month can be changed (BR-06); past months are read-only (FR-BUD-08). */
  editable: boolean;
  /** `null` when there is no overall budget that month. */
  overall: BudgetFigures | null;
  categories: CategoryBudget[];
  /** FR-BUD-09: category limits add up to more than the overall limit (both must exist). */
  overAllocated: boolean;
  /** Empty for past months. */
  availableCategories: BudgetCategoryOption[];
};

function figures(spentMinor: number, limitMinor: number): BudgetFigures {
  return {
    limitMinor,
    spentMinor,
    remainingMinor: remainingMinor(spentMinor, limitMinor),
    percentUsed: percentUsed(spentMinor, limitMinor),
    progress: budgetProgress(spentMinor, limitMinor),
    status: budgetStatus(spentMinor, limitMinor),
  };
}

function invalid(issues: { path: PropertyKey[] }[]): BudgetError {
  const fields = issues.map((issue) => issue.path.join('.')).join(', ');
  return new BudgetError('INVALID_INPUT', `Invalid field(s): ${fields}.`);
}

/** BR-06: the clock's month must be a valid month; writes never take a month from the caller. */
function checkMonth(clock: BudgetClock): void {
  const result = budgetMonthSchema(clock.month).safeParse(clock.month);
  if (!result.success) throw invalid(result.error.issues);
}

/**
 * The budgets of `month` with their spent amounts and status (FR-BUD-05–09), read in one
 * transaction so they belong together. `month` may be the current month or an earlier one.
 */
export function loadBudgetMonth(
  db: DbClient,
  month: MonthKey,
  now: Date = new Date(),
): Promise<BudgetMonth> {
  const current = monthKey(now);
  if (!isValidMonthKey(month) || month > current) {
    return Promise.reject(new BudgetError('INVALID_INPUT', `Month "${month}" cannot be shown.`));
  }
  const range = monthKeyRange(month);
  const editable = month === current;

  return db.withTransaction(async (tx) => {
    const overallLimit = await getOverallLimit(tx, month);
    const budgets = await listCategoryBudgets(tx, month);
    // FR-BUD-07: the overall budget counts every expense, with or without a category budget.
    const { expenseMinor } = await sumByTypeInRange(tx, range.start, range.endExclusive);
    const totals = await sumExpensesByCategoryInRange(tx, range.start, range.endExclusive);
    const spentByCategory = new Map(totals.map((total) => [total.categoryId, total.totalMinor]));

    const categories = budgets.map((budget) => ({
      categoryId: budget.categoryId,
      categoryName: budget.categoryName,
      categoryIcon: budget.categoryIcon,
      categoryColor: budget.categoryColor,
      categoryArchived: budget.categoryArchived,
      ...figures(spentByCategory.get(budget.categoryId) ?? 0, budget.limitMinor),
    }));

    // Each limit is at most ~10^10, so the sum of every category's limit stays a safe integer.
    const categoryLimitsTotal = budgets.reduce((sum, budget) => sum + budget.limitMinor, 0);

    let availableCategories: BudgetCategoryOption[] = [];
    if (editable) {
      const budgeted = new Set(budgets.map((budget) => budget.categoryId));
      availableCategories = (await listCategories(tx, 'expense', false))
        .filter((category) => !budgeted.has(category.id))
        .map(({ id, name, icon, color }) => ({ id, name, icon, color }));
    }

    return {
      month,
      editable,
      overall: overallLimit === null ? null : figures(expenseMinor, overallLimit),
      categories,
      overAllocated: overallLimit !== null && categoryLimitsTotal > overallLimit,
      availableCategories,
    };
  });
}

/**
 * Sets or changes a budget from the current month (FR-BUD-01–04): an overall budget
 * (`categoryId` null) or one for an active expense category. Nothing is written if a check fails.
 */
export async function setBudget(
  db: DbClient,
  input: unknown,
  clock: BudgetClock = systemClock(),
): Promise<void> {
  checkMonth(clock);
  const parsed = budgetInputSchema.safeParse(input);
  if (!parsed.success) throw invalid(parsed.error.issues);
  const { categoryId, amountMinor } = parsed.data;

  await db.withTransaction(async (tx) => {
    if (categoryId !== null) {
      const category = await getCategoryById(tx, categoryId);
      if (!category) throw new BudgetError('CATEGORY_NOT_FOUND', `No category ${categoryId}.`);
      if (category.type !== 'expense') {
        throw new BudgetError(
          'BUDGET_CATEGORY_NOT_EXPENSE',
          `Category ${categoryId} is an income category.`,
        );
      }
      if (category.isArchived) {
        throw new BudgetError('CATEGORY_ARCHIVED', `Category ${categoryId} is archived.`);
      }
    }
    await upsertBudgetRecord(tx, { categoryId, month: clock.month, amountMinor }, clock.now);
  });
}

/**
 * Removes a budget from the current month onward (FR-BUD-04) by writing a removal marker
 * (DATABASE_DESIGN.md §5.3.1); earlier months keep their limit. If no budget is in effect this
 * month, nothing is written — a needless marker would count as budget history (D-53).
 */
export async function removeBudget(
  db: DbClient,
  input: unknown,
  clock: BudgetClock = systemClock(),
): Promise<void> {
  checkMonth(clock);
  const parsed = budgetRemoveSchema.safeParse(input);
  if (!parsed.success) throw invalid(parsed.error.issues);
  const { categoryId } = parsed.data;

  await db.withTransaction(async (tx) => {
    const limit =
      categoryId === null
        ? await getOverallLimit(tx, clock.month)
        : await getCategoryLimit(tx, categoryId, clock.month);
    if (limit === null) {
      throw new BudgetError('BUDGET_NOT_FOUND', `No budget in effect for ${clock.month}.`);
    }
    await upsertBudgetRecord(tx, { categoryId, month: clock.month, amountMinor: null }, clock.now);
  });
}
