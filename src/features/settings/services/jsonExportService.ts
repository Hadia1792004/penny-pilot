import type { DbClient } from '@/db/client';
import {
  listBudgetsForExport,
  listCategoriesForExport,
  listTransactionsForJsonExport,
  type ExportBudget,
  type ExportCategory,
  type ExportTransaction,
} from '@/db/repositories/exportRepository';
import type { DateKey } from '@/lib/dates';

/**
 * Export all data as JSON (FR-SET-05, D-116) — every live category, transaction and budget
 * record, alongside the transactions-only CSV (D-94). Amounts are integer paisa, as stored
 * (D-27); the file says so, with the currency and a format version, so it can be read later
 * without guessing. It contains no account, token or Firebase setting.
 */

export const JSON_EXPORT_FORMAT = 'hisaab-export';
export const JSON_EXPORT_VERSION = 1;

export type JsonExport = {
  format: typeof JSON_EXPORT_FORMAT;
  formatVersion: typeof JSON_EXPORT_VERSION;
  app: { name: 'Hisaab'; version: string };
  exportedAt: string;
  currency: 'PKR';
  amountUnit: 'paisa';
  categories: ExportCategory[];
  transactions: ExportTransaction[];
  budgets: ExportBudget[];
};

/** `penny-pilot-data-2026-11-20.json` for the device's date (D-124); the contents keep `hisaab-export`. */
export function jsonExportFileName(today: DateKey): string {
  return `penny-pilot-data-${today}.json`;
}

export async function buildDataExport(
  db: DbClient,
  appVersion: string,
  exportedAt: string = new Date().toISOString(),
): Promise<JsonExport> {
  return {
    format: JSON_EXPORT_FORMAT,
    formatVersion: JSON_EXPORT_VERSION,
    app: { name: 'Hisaab', version: appVersion },
    exportedAt,
    currency: 'PKR',
    amountUnit: 'paisa',
    categories: await listCategoriesForExport(db),
    transactions: await listTransactionsForJsonExport(db),
    budgets: await listBudgetsForExport(db),
  };
}

/** The file's text: indented, so it can be read in any text editor. */
export function toJsonText(data: JsonExport): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}
