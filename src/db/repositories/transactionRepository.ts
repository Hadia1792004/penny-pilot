import type { DateKey } from '@/lib/dates';
import type { TransactionType } from '@/lib/money';

import type { DbClient } from '../client';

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

/** Replaces every editable field; returns the number of rows changed (0 = no such id). */
export async function updateTransaction(
  db: DbClient,
  id: number,
  values: TransactionValues,
  now: string,
): Promise<number> {
  const result = await db.run(
    `UPDATE transactions
     SET type = ?, amount_minor = ?, category_id = ?, date = ?, note = ?, updated_at = ?
     WHERE id = ?`,
    [values.type, values.amountMinor, values.categoryId, values.date, values.note, now, id],
  );
  return result.changes;
}

/** Deletes a transaction; returns the number of rows deleted (0 = no such id). */
export async function deleteTransaction(db: DbClient, id: number): Promise<number> {
  const result = await db.run('DELETE FROM transactions WHERE id = ?', [id]);
  return result.changes;
}

export async function getTransactionById(
  db: DbClient,
  id: number,
): Promise<TransactionRecord | null> {
  const row = await db.getFirst<TransactionRow>(
    `SELECT ${COLUMNS} FROM transactions t WHERE t.id = ?`,
    [id],
  );
  return row ? toRecord(row) : null;
}

/** The `limit` most recent transactions with their category's name, icon and colour. */
export async function listRecentTransactions(
  db: DbClient,
  limit: number,
): Promise<TransactionListItem[]> {
  const rows = await db.getAll<TransactionListRow>(
    `SELECT ${COLUMNS}, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
     FROM transactions t JOIN categories c ON c.id = t.category_id
     ${NEWEST_FIRST} LIMIT ?`,
    [limit],
  );
  return rows.map((row) => ({
    ...toRecord(row),
    categoryName: row.category_name,
    categoryIcon: row.category_icon,
    categoryColor: row.category_color,
  }));
}

const TOTALS = `SELECT
  COALESCE(SUM(CASE WHEN type = 'income' THEN amount_minor END), 0) AS income_minor,
  COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_minor END), 0) AS expense_minor
FROM transactions`;

type TotalsRow = { income_minor: number; expense_minor: number };

function toTotals(row: TotalsRow | null): TypeTotals {
  return { incomeMinor: row?.income_minor ?? 0, expenseMinor: row?.expense_minor ?? 0 };
}

/** Income and expense totals over all transactions (for the balance, FR-DSH-01). */
export async function sumAllByType(db: DbClient): Promise<TypeTotals> {
  return toTotals(await db.getFirst<TotalsRow>(TOTALS));
}

/** Income and expense totals for dates in `[start, endExclusive)` (FR-DSH-02). */
export async function sumByTypeInRange(
  db: DbClient,
  start: DateKey,
  endExclusive: DateKey,
): Promise<TypeTotals> {
  return toTotals(
    await db.getFirst<TotalsRow>(`${TOTALS} WHERE date >= ? AND date < ?`, [start, endExclusive]),
  );
}
