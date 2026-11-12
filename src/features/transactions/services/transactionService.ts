import type { DbClient } from '@/db/client';
import { getCategoryById } from '@/db/repositories/categoryRepository';
import {
  deleteTransaction as deleteRow,
  getTransactionById,
  insertTransaction,
  listRecentTransactions,
  sumAllByType,
  sumByTypeInRange,
  updateTransaction as updateRow,
  type TransactionListItem,
  type TransactionRecord,
} from '@/db/repositories/transactionRepository';
import { monthRange, todayKey, type DateKey } from '@/lib/dates';
import { transactionInputSchema, type TransactionInput } from '@/validation/transaction';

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
};

/**
 * Everything Home shows from transactions (FR-DSH-01–03), read in one transaction so the figures
 * belong together. `today` decides the current month on the device's local calendar.
 */
export function loadDashboard(db: DbClient, today: Date = new Date()): Promise<Dashboard> {
  const month = monthRange(today);
  return db.withTransaction(async (tx) => {
    const all = await sumAllByType(tx);
    const thisMonth = await sumByTypeInRange(tx, month.start, month.endExclusive);
    const recent = await listRecentTransactions(tx, RECENT_TRANSACTION_COUNT);
    return {
      // Both totals are checked safe integers ≥ 0, so the difference is exact (§6.5).
      balanceMinor: all.incomeMinor - all.expenseMinor,
      monthIncomeMinor: thisMonth.incomeMinor,
      monthExpenseMinor: thisMonth.expenseMinor,
      recent,
    };
  });
}
