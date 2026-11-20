import type { TransactionType } from '@/lib/money';

import type { DbClient } from '../client';

/**
 * The live data the JSON export lists (FR-SET-05, D-116). Rows marked deleted (D-101) are left
 * out; archived categories are included and say so. Records are named by their global `uid`
 * (D-101), never by the phone's own integer ids.
 */

export type ExportCategory = {
  id: string;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  isDefault: boolean;
  isArchived: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type ExportTransaction = {
  id: string;
  type: TransactionType;
  amountMinor: number;
  categoryId: string;
  date: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ExportBudget = {
  /** `null` = the overall budget. */
  categoryId: string | null;
  effectiveMonth: string;
  /** `null` = the budget was removed from this month on. */
  amountMinor: number | null;
  createdAt: string;
  updatedAt: string;
};

export async function listCategoriesForExport(db: DbClient): Promise<ExportCategory[]> {
  const rows = await db.getAll<
    Omit<ExportCategory, 'isDefault' | 'isArchived'> & {
      isDefault: number;
      isArchived: number;
    }
  >(
    `SELECT uid AS id, name, type, icon, color, is_default AS isDefault, is_archived AS isArchived,
       sort_order AS sortOrder, created_at AS createdAt, updated_at AS updatedAt
     FROM categories WHERE deleted_at IS NULL ORDER BY type, sort_order, id`,
  );
  return rows.map((row) => ({
    ...row,
    isDefault: row.isDefault === 1,
    isArchived: row.isArchived === 1,
  }));
}

/** Newest first, like the history and the CSV export. */
export async function listTransactionsForJsonExport(db: DbClient): Promise<ExportTransaction[]> {
  return db.getAll<ExportTransaction>(
    `SELECT t.uid AS id, t.type, t.amount_minor AS amountMinor, c.uid AS categoryId, t.date,
       t.note, t.created_at AS createdAt, t.updated_at AS updatedAt
     FROM transactions t JOIN categories c ON c.id = t.category_id
     WHERE t.deleted_at IS NULL ORDER BY t.date DESC, t.created_at DESC, t.id DESC`,
  );
}

export async function listBudgetsForExport(db: DbClient): Promise<ExportBudget[]> {
  return db.getAll<ExportBudget>(
    `SELECT c.uid AS categoryId, b.effective_month AS effectiveMonth, b.amount_minor AS amountMinor,
       b.created_at AS createdAt, b.updated_at AS updatedAt
     FROM budgets b LEFT JOIN categories c ON c.id = b.category_id
     WHERE b.deleted_at IS NULL ORDER BY b.effective_month, b.id`,
  );
}
