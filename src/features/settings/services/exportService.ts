import type { DbClient } from '@/db/client';
import { listTransactionsForExport } from '@/db/repositories/transactionRepository';
import { toCsv } from '@/lib/csv';
import type { DateKey } from '@/lib/dates';
import { formatMinorPlain, type TransactionType } from '@/lib/money';

/** Columns in the documented order (FEATURES.md §4); the header names the currency (D-94). */
export const CSV_HEADER = ['Date', 'Type', 'Category', 'Amount (Rs)', 'Note'] as const;

const TYPE_LABELS: Record<TransactionType, string> = { expense: 'Expense', income: 'Income' };

/** `penny-pilot-transactions-2026-11-16.csv` for the device's date (FEATURES.md §4, D-124). */
export function exportFileName(today: DateKey): string {
  return `penny-pilot-transactions-${today}.csv`;
}

/**
 * Every transaction as CSV text (FR-SET-05, D-94), newest first: ISO date, `Expense` / `Income`,
 * the category's name (archived ones by name only), the amount as a plain decimal with two
 * places, and the note (empty when there is none). `null` when there are no transactions, so no
 * empty file is shared.
 */
export async function buildTransactionsCsv(db: DbClient): Promise<string | null> {
  const rows = await listTransactionsForExport(db);
  if (rows.length === 0) return null;
  return toCsv([
    CSV_HEADER,
    ...rows.map((row) => [
      row.date,
      TYPE_LABELS[row.type],
      row.categoryName,
      formatMinorPlain(row.amountMinor),
      row.note ?? '',
    ]),
  ]);
}
