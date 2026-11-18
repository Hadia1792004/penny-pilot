import type { DateKey } from '@/lib/dates';
import type { TransactionType } from '@/lib/money';

import type { DbClient, SqlValue } from '../client';

/**
 * Transactions table (DATABASE_DESIGN.md §4.2) — parameterised SQL only. Business rules (the
 * category is active and matches the type) are checked by the service; the triggers check again.
 * Totals are summed in SQL; the client rejects any total that is not a safe integer (§6.5).
 */

export type TransactionRecord = {
  id: number;
  type: TransactionType;
  amountMinor: number;
  categoryId: number;
  date: DateKey;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

/** A transaction with what a list row shows of its category (even if archived since). */
export type TransactionListItem = TransactionRecord & {
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
};

/** The values written by insert and update; already validated by the service. */
export type TransactionValues = {
  type: TransactionType;
  amountMinor: number;
  categoryId: number;
  date: DateKey;
  note: string | null;
};

export type TypeTotals = { incomeMinor: number; expenseMinor: number };

type TransactionRow = {
  id: number;
  type: TransactionType;
  amount_minor: number;
  category_id: number;
  date: string;
  note: string | null;
  created_at: string;
  updated_at: string;
};

type TransactionListRow = TransactionRow & {
  category_name: string;
  category_icon: string;
  category_color: string;
};

const COLUMNS =
  't.id, t.type, t.amount_minor, t.category_id, t.date, t.note, t.created_at, t.updated_at';

/**
 * Only live rows: a transaction marked deleted (D-101) is kept for sync but never read. Every
 * query in this file uses it; `softDelete.test.ts` checks each one.
 */
const LIVE = 't.deleted_at IS NULL';

/** Newest first (FR-DSH-03): by date, then creation time, then id for identical times. */
const NEWEST_FIRST = 'ORDER BY t.date DESC, t.created_at DESC, t.id DESC';

function toRecord(row: TransactionRow): TransactionRecord {
  return {
    id: row.id,
    type: row.type,
    amountMinor: row.amount_minor,
    categoryId: row.category_id,
    date: row.date,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Adds a transaction and returns its id. */
export async function insertTransaction(
  db: DbClient,
  values: TransactionValues,
  now: string,
): Promise<number> {
  const result = await db.run(
    `INSERT INTO transactions (type, amount_minor, category_id, date, note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [values.type, values.amountMinor, values.categoryId, values.date, values.note, now, now],
  );
  return result.lastInsertRowId;
}

/** Replaces every editable field; returns the number of rows changed (0 = no such live id). */
export async function updateTransaction(
  db: DbClient,
  id: number,
  values: TransactionValues,
  now: string,
): Promise<number> {
  const result = await db.run(
    `UPDATE transactions
     SET type = ?, amount_minor = ?, category_id = ?, date = ?, note = ?, updated_at = ?
     WHERE id = ? AND deleted_at IS NULL`,
    [values.type, values.amountMinor, values.categoryId, values.date, values.note, now, id],
  );
  return result.changes;
}

/**
 * Deletes a live transaction (D-101): removed for good if it was never uploaded
 * (`synced_rev = 0`), otherwise marked deleted at `now` so the deletion can be synced. Returns
 * the number of rows affected (0 = no such live id). Run inside a transaction.
 */
export async function deleteTransaction(db: DbClient, id: number, now: string): Promise<number> {
  const removed = await db.run(
    'DELETE FROM transactions WHERE id = ? AND synced_rev = 0 AND deleted_at IS NULL',
    [id],
  );
  if (removed.changes > 0) return removed.changes;
  const marked = await db.run(
    'UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
    [now, now, id],
  );
  return marked.changes;
}

/** A transaction as the CSV export lists it (FR-SET-05). */
export type ExportRow = {
  date: string;
  type: TransactionType;
  /** The category's current name; archived categories keep their name. */
  categoryName: string;
  amountMinor: number;
  note: string | null;
};

/** Every transaction with its category name, newest first like the history (FR-SET-05, D-94). */
export async function listTransactionsForExport(db: DbClient): Promise<ExportRow[]> {
  return db.getAll<ExportRow>(
    `SELECT t.date, t.type, c.name AS categoryName, t.amount_minor AS amountMinor, t.note
     FROM transactions t JOIN categories c ON c.id = t.category_id
     WHERE ${LIVE} ${NEWEST_FIRST}`,
  );
}

/**
 * Deletes every live transaction (Reset all data, DATABASE_DESIGN.md §8.2 step 1) with the same
 * rule as `deleteTransaction` (D-101). Returns the number of rows affected.
 */
export async function deleteAllTransactions(db: DbClient, now: string): Promise<number> {
  const removed = await db.run(
    'DELETE FROM transactions WHERE synced_rev = 0 AND deleted_at IS NULL',
  );
  const marked = await db.run(
    'UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE deleted_at IS NULL',
    [now, now],
  );
  return removed.changes + marked.changes;
}

export async function getTransactionById(
  db: DbClient,
  id: number,
): Promise<TransactionRecord | null> {
  const row = await db.getFirst<TransactionRow>(
    `SELECT ${COLUMNS} FROM transactions t WHERE t.id = ? AND ${LIVE}`,
    [id],
  );
  return row ? toRecord(row) : null;
}

/**
 * The `limit` most recent transactions with their category's name, icon and colour; with `range`,
 * only those dated in `[start, endExclusive)` (a past month on Home, D-100).
 */
export async function listRecentTransactions(
  db: DbClient,
  limit: number,
  range?: { start: DateKey; endExclusive: DateKey },
): Promise<TransactionListItem[]> {
  const where = range ? `WHERE ${LIVE} AND t.date >= ? AND t.date < ?` : `WHERE ${LIVE}`;
  const params: SqlValue[] = range ? [range.start, range.endExclusive, limit] : [limit];
  const rows = await db.getAll<TransactionListRow>(
    `SELECT ${COLUMNS}, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
     FROM transactions t JOIN categories c ON c.id = t.category_id
     ${where} ${NEWEST_FIRST} LIMIT ?`,
    params,
  );
  return rows.map(toListItem);
}

function toListItem(row: TransactionListRow): TransactionListItem {
  return {
    ...toRecord(row),
    categoryName: row.category_name,
    categoryIcon: row.category_icon,
    categoryColor: row.category_color,
  };
}

/** What to search for in the history (FR-HIS-02–06); `null` means "no condition". */
export type TransactionSearch = {
  search: string | null;
  type: TransactionType | null;
  /** Empty = every category. */
  categoryIds: readonly number[];
  start: DateKey | null;
  endExclusive: DateKey | null;
  sort: 'newest' | 'oldest' | 'highest' | 'lowest';
};

/** Fixed sort orders (never built from input); equal amounts are newest first (D-65). */
const SORT_ORDERS: Record<TransactionSearch['sort'], string> = {
  newest: NEWEST_FIRST,
  oldest: 'ORDER BY t.date ASC, t.created_at ASC, t.id ASC',
  highest: 'ORDER BY t.amount_minor DESC, t.date DESC, t.created_at DESC, t.id DESC',
  lowest: 'ORDER BY t.amount_minor ASC, t.date DESC, t.created_at DESC, t.id DESC',
};

/** Makes `%`, `_` and `\` in typed text match literally in `LIKE … ESCAPE '\'`. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/**
 * The shared `FROM … WHERE` of the history queries. Every value is a bound parameter; only the
 * number of `?` in `IN (…)` depends on the input. Search is case-insensitive for A–Z (`LIKE`)
 * and matches the note or the category name, so rows without a note can still match.
 */
function searchFrom(search: TransactionSearch): { sql: string; params: SqlValue[] } {
  const conditions: string[] = [LIVE];
  const params: SqlValue[] = [];
  if (search.search !== null) {
    const pattern = `%${escapeLike(search.search)}%`;
    conditions.push("(t.note LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\')");
    params.push(pattern, pattern);
  }
  if (search.type !== null) {
    conditions.push('t.type = ?');
    params.push(search.type);
  }
  if (search.categoryIds.length > 0) {
    conditions.push(`t.category_id IN (${search.categoryIds.map(() => '?').join(', ')})`);
    params.push(...search.categoryIds);
  }
  if (search.start !== null) {
    conditions.push('t.date >= ?');
    params.push(search.start);
  }
  if (search.endExclusive !== null) {
    conditions.push('t.date < ?');
    params.push(search.endExclusive);
  }
  return {
    sql: `FROM transactions t JOIN categories c ON c.id = t.category_id
     WHERE ${conditions.join(' AND ')}`,
    params,
  };
}

/** Every matching transaction with its category, in the chosen order (FR-HIS-01–07). */
export async function searchTransactions(
  db: DbClient,
  search: TransactionSearch,
): Promise<TransactionListItem[]> {
  const from = searchFrom(search);
  const rows = await db.getAll<TransactionListRow>(
    `SELECT ${COLUMNS}, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
     ${from.sql} ${SORT_ORDERS[search.sort]}`,
    from.params,
  );
  return rows.map(toListItem);
}

/** Count and totals of the matching transactions — the summary line of §5.5. */
export type SearchSummary = TypeTotals & { count: number };

export async function summarizeTransactions(
  db: DbClient,
  search: TransactionSearch,
): Promise<SearchSummary> {
  const from = searchFrom(search);
  const row = await db.getFirst<TotalsRow & { count: number }>(
    `SELECT COUNT(*) AS count,
       COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount_minor END), 0) AS income_minor,
       COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount_minor END), 0) AS expense_minor
     ${from.sql}`,
    from.params,
  );
  return { count: row?.count ?? 0, ...toTotals(row) };
}

/** Income minus expenses per date of the matching transactions, newest date first (FR-HIS-01). */
export type DailyNet = { date: DateKey; netMinor: number };

export async function dailyNetTotals(db: DbClient, search: TransactionSearch): Promise<DailyNet[]> {
  const from = searchFrom(search);
  const rows = await db.getAll<{ date: string; net_minor: number }>(
    `SELECT t.date AS date,
       SUM(CASE WHEN t.type = 'income' THEN t.amount_minor ELSE -t.amount_minor END) AS net_minor
     ${from.sql} GROUP BY t.date ORDER BY t.date DESC`,
    from.params,
  );
  return rows.map((row) => ({ date: row.date, netMinor: row.net_minor }));
}

/** Whether any live transaction exists at all, whatever the filters (§5.5 empty states). */
export async function hasTransactions(db: DbClient): Promise<boolean> {
  const row = await db.getFirst<{ found: number }>(
    `SELECT EXISTS (SELECT 1 FROM transactions t WHERE ${LIVE}) AS found`,
  );
  return row?.found === 1;
}

const TOTALS = `SELECT
  COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount_minor END), 0) AS income_minor,
  COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount_minor END), 0) AS expense_minor
FROM transactions t WHERE ${LIVE}`;

type TotalsRow = { income_minor: number; expense_minor: number };

function toTotals(row: TotalsRow | null): TypeTotals {
  return { incomeMinor: row?.income_minor ?? 0, expenseMinor: row?.expense_minor ?? 0 };
}

/** Income and expense totals over all transactions (for the balance, FR-DSH-01). */
export async function sumAllByType(db: DbClient): Promise<TypeTotals> {
  return toTotals(await db.getFirst<TotalsRow>(TOTALS));
}

/** Expenses of one category in a date range (budget spent, BR-03). */
export type CategoryTotal = { categoryId: number; totalMinor: number };

/** Expense totals per category for dates in `[start, endExclusive)` (DATABASE_DESIGN.md §8.1). */
export async function sumExpensesByCategoryInRange(
  db: DbClient,
  start: DateKey,
  endExclusive: DateKey,
): Promise<CategoryTotal[]> {
  const rows = await db.getAll<{ category_id: number; total: number }>(
    `SELECT t.category_id, SUM(t.amount_minor) AS total
     FROM transactions t
     WHERE ${LIVE} AND t.type = 'expense' AND t.date >= ? AND t.date < ?
     GROUP BY t.category_id`,
    [start, endExclusive],
  );
  return rows.map((row) => ({ categoryId: row.category_id, totalMinor: row.total }));
}

/** Income and expense totals of one calendar month (`YYYY-MM`). */
export type MonthTotals = TypeTotals & { month: string };

/**
 * Income and expense totals per month for dates in `[start, endExclusive)`, oldest first; months
 * without transactions are absent (FR-REP-03).
 */
export async function sumByTypeByMonth(
  db: DbClient,
  start: DateKey,
  endExclusive: DateKey,
): Promise<MonthTotals[]> {
  const rows = await db.getAll<TotalsRow & { month: string }>(
    `SELECT substr(t.date, 1, 7) AS month,
       COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount_minor END), 0) AS income_minor,
       COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount_minor END), 0) AS expense_minor
     FROM transactions t
     WHERE ${LIVE} AND t.date >= ? AND t.date < ?
     GROUP BY month ORDER BY month`,
    [start, endExclusive],
  );
  return rows.map((row) => ({ month: row.month, ...toTotals(row) }));
}

/** Expenses of one date. */
export type DayTotal = { date: DateKey; expenseMinor: number };

/** Expense totals per date in `[start, endExclusive)`, oldest first; days without expenses absent. */
export async function sumExpensesByDay(
  db: DbClient,
  start: DateKey,
  endExclusive: DateKey,
): Promise<DayTotal[]> {
  const rows = await db.getAll<{ date: string; total: number }>(
    `SELECT t.date, SUM(t.amount_minor) AS total
     FROM transactions t
     WHERE ${LIVE} AND t.type = 'expense' AND t.date >= ? AND t.date < ?
     GROUP BY t.date ORDER BY t.date`,
    [start, endExclusive],
  );
  return rows.map((row) => ({ date: row.date, expenseMinor: row.total }));
}

/** An expense category's total in a period, with what the ranked list shows of it. */
export type CategoryExpenseTotal = {
  categoryId: number;
  totalMinor: number;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  /** History keeps archived categories, so a period can include one. */
  categoryArchived: boolean;
};

/**
 * Expense totals per category in `[start, endExclusive)` with the category's details, largest
 * first; equal totals in the Manage Categories order (FR-REP-05).
 */
export async function listExpenseTotalsByCategory(
  db: DbClient,
  start: DateKey,
  endExclusive: DateKey,
): Promise<CategoryExpenseTotal[]> {
  const rows = await db.getAll<{
    category_id: number;
    total: number;
    name: string;
    icon: string;
    color: string;
    is_archived: number;
  }>(
    `SELECT t.category_id, SUM(t.amount_minor) AS total,
       c.name, c.icon, c.color, c.is_archived
     FROM transactions t JOIN categories c ON c.id = t.category_id
     WHERE ${LIVE} AND t.type = 'expense' AND t.date >= ? AND t.date < ?
     GROUP BY t.category_id
     ORDER BY total DESC, c.sort_order, c.name COLLATE NOCASE, c.id`,
    [start, endExclusive],
  );
  return rows.map((row) => ({
    categoryId: row.category_id,
    totalMinor: row.total,
    categoryName: row.name,
    categoryIcon: row.icon,
    categoryColor: row.color,
    categoryArchived: row.is_archived === 1,
  }));
}

/** Income and expense totals for dates in `[start, endExclusive)` (FR-DSH-02). */
export async function sumByTypeInRange(
  db: DbClient,
  start: DateKey,
  endExclusive: DateKey,
): Promise<TypeTotals> {
  return toTotals(
    await db.getFirst<TotalsRow>(`${TOTALS} AND t.date >= ? AND t.date < ?`, [start, endExclusive]),
  );
}
