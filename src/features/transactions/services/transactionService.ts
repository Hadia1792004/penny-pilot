import type { DbClient } from '@/db/client';
import { getOverallLimit } from '@/db/repositories/budgetRepository';
import { getCategoryById } from '@/db/repositories/categoryRepository';
import {
  dailyNetTotals,
  deleteTransaction as deleteRow,
  getTransactionById,
  hasTransactions,
  insertTransaction,
  listRecentTransactions,
  searchTransactions,
  summarizeTransactions,
  sumAllByType,
  sumByTypeInRange,
  updateTransaction as updateRow,
  type DailyNet,
  type SearchSummary,
  type TransactionListItem,
  type TransactionRecord,
} from '@/db/repositories/transactionRepository';
import { budgetFigures, type BudgetFigures } from '@/lib/budgetStatus';
import { monthKey, monthRange, todayKey, type DateKey } from '@/lib/dates';
import { transactionInputSchema, type TransactionInput } from '@/validation/transaction';

import { isValidCustomRange, toHistoryQuery, type HistoryFilters } from './query';

/**
 * Transaction business rules (APP_ARCHITECTURE.md §3.2, FR-TXN-01–09). Every write re-validates
 * its input with Zod, then checks the category inside the same database transaction as the
 * write; the database triggers are the final safeguard. No React or UI code.
 */

export type TransactionErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'CATEGORY_NOT_FOUND'
  | 'CATEGORY_ARCHIVED'
  | 'CATEGORY_TYPE_MISMATCH';

export class TransactionError extends Error {
  readonly code: TransactionErrorCode;

  constructor(code: TransactionErrorCode, detail: string) {
    super(`${code}: ${detail}`);
    this.name = 'TransactionError';
    this.code = code;
  }
}

/** The clock used by a write; tests pass fixed values. */
export type Clock = { now: string; today: DateKey };

const systemClock = (): Clock => ({ now: new Date().toISOString(), today: todayKey() });

function validate(input: unknown, today: DateKey): TransactionInput {
  const result = transactionInputSchema(today).safeParse(input);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new TransactionError('INVALID_INPUT', `Invalid field(s): ${fields}.`);
  }
  return result.data;
}

/**
 * The category must exist and have the transaction's type (FR-TXN-09). It must be active, unless
 * an edit keeps the transaction's own category that was archived since (FR-TXN-07).
 */
async function checkCategory(
  tx: DbClient,
  input: TransactionInput,
  keptCategoryId: number | null,
): Promise<void> {
  const category = await getCategoryById(tx, input.categoryId);
  if (!category) {
    throw new TransactionError('CATEGORY_NOT_FOUND', `No category ${input.categoryId}.`);
  }
  if (category.type !== input.type) {
    throw new TransactionError(
      'CATEGORY_TYPE_MISMATCH',
      `A ${input.type} cannot use the ${category.type} category ${category.id}.`,
    );
  }
  if (category.isArchived && category.id !== keptCategoryId) {
    throw new TransactionError('CATEGORY_ARCHIVED', `Category ${category.id} is archived.`);
  }
}

/** Adds a transaction (FR-TXN-01) and returns its id. */
export async function createTransaction(
  db: DbClient,
  input: unknown,
  clock: Clock = systemClock(),
): Promise<number> {
  const values = validate(input, clock.today);
  return db.withTransaction(async (tx) => {
    await checkCategory(tx, values, null);
    return insertTransaction(tx, values, clock.now);
  });
}

/** Changes every field of a transaction, with the same rules as adding one (FR-TXN-07). */
export async function updateTransaction(
  db: DbClient,
  id: number,
  input: unknown,
  clock: Clock = systemClock(),
): Promise<void> {
  const values = validate(input, clock.today);
  await db.withTransaction(async (tx) => {
    const existing = await getTransactionById(tx, id);
    if (!existing) throw new TransactionError('NOT_FOUND', `No transaction ${id}.`);
    await checkCategory(tx, values, existing.categoryId);
    await updateRow(tx, id, values, clock.now);
  });
}

/** Deletes a transaction (FR-TXN-08; the screen asks for confirmation first). */
export async function deleteTransaction(db: DbClient, id: number): Promise<void> {
  if ((await deleteRow(db, id)) === 0) {
    throw new TransactionError('NOT_FOUND', `No transaction ${id}.`);
  }
}

export function getTransaction(db: DbClient, id: number): Promise<TransactionRecord | null> {
  return getTransactionById(db, id);
}

/** Number of recent transactions on Home (FR-DSH-03). */
export const RECENT_TRANSACTION_COUNT = 5;

export type Dashboard = {
  /** All-time income − all-time expenses (FR-DSH-01); may be negative. */
  balanceMinor: number;
  /** Totals for the current calendar month (FR-DSH-02). */
  monthIncomeMinor: number;
  monthExpenseMinor: number;
  recent: TransactionListItem[];
  /**
   * The overall budget this month (FR-DSH-04), spent = this month's expenses (FR-BUD-07);
   * `null` when none is set, so Home shows the prompt.
   */
  budget: BudgetFigures | null;
};

/**
 * Everything Home shows (FR-DSH-01–04), read in one transaction so the figures belong together.
 * `today` decides the current month on the device's local calendar.
 */
export function loadDashboard(db: DbClient, today: Date = new Date()): Promise<Dashboard> {
  const month = monthRange(today);
  return db.withTransaction(async (tx) => {
    const all = await sumAllByType(tx);
    const thisMonth = await sumByTypeInRange(tx, month.start, month.endExclusive);
    const recent = await listRecentTransactions(tx, RECENT_TRANSACTION_COUNT);
    const limit = await getOverallLimit(tx, monthKey(today));
    return {
      // Both totals are checked safe integers ≥ 0, so the difference is exact (§6.5).
      balanceMinor: all.incomeMinor - all.expenseMinor,
      monthIncomeMinor: thisMonth.incomeMinor,
      monthExpenseMinor: thisMonth.expenseMinor,
      recent,
      budget: limit === null ? null : budgetFigures(thisMonth.expenseMinor, limit),
    };
  });
}

/** What the Transactions screen shows for its filters (UI_UX_AND_BRANDING.md §5.5). */
export type History = {
  items: TransactionListItem[];
  /** Count and totals of `items` (the summary line). */
  summary: SearchSummary;
  /** Net per date of `items`, newest date first (section headers, FR-HIS-01). */
  dailyNet: DailyNet[];
  /** Whether any transaction exists, to tell "No transactions yet" from "no matches" (D-66). */
  anyTransactions: boolean;
};

/**
 * Searches, filters and sorts the history (FR-HIS-01–07), read in one transaction so the list
 * and its totals belong together. `now` decides "this month" on the local calendar. A custom
 * range whose start is after its end is rejected (TC-HIS-07).
 */
export function loadHistory(
  db: DbClient,
  filters: HistoryFilters,
  now: Date = new Date(),
): Promise<History> {
  if (typeof filters.range === 'object' && !isValidCustomRange(filters.range)) {
    return Promise.reject(
      new TransactionError('INVALID_INPUT', 'The custom range starts after it ends.'),
    );
  }
  const query = toHistoryQuery(filters, now);
  return db.withTransaction(async (tx) => ({
    items: await searchTransactions(tx, query),
    summary: await summarizeTransactions(tx, query),
    dailyNet: await dailyNetTotals(tx, query),
    anyTransactions: await hasTransactions(tx),
  }));
}
