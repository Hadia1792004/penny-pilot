import type { TransactionType } from '@/lib/money';

import type { DbClient } from '../client';

/**
 * Categories table (DATABASE_DESIGN.md §4.1) — the read operations the transaction form and
 * service need (Phase 3 task 6). Create, edit, archive and delete arrive in Phase 4.
 */

export type Category = {
  id: number;
  name: string;
  type: TransactionType;
  /** Ionicons name from the curated set; checked by the UI before display. */
  icon: string;
  /** Category colour token, e.g. `cat.blue`; checked by the UI before display. */
  color: string;
  isDefault: boolean;
  isArchived: boolean;
  sortOrder: number;
};

type CategoryRow = {
  id: number;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  is_default: number;
  is_archived: number;
  sort_order: number;
};

const COLUMNS = 'id, name, type, icon, color, is_default, is_archived, sort_order';

function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    icon: row.icon,
    color: row.color,
    isDefault: row.is_default === 1,
    isArchived: row.is_archived === 1,
    sortOrder: row.sort_order,
  };
}

export async function getCategoryById(db: DbClient, id: number): Promise<Category | null> {
  const row = await db.getFirst<CategoryRow>(`SELECT ${COLUMNS} FROM categories WHERE id = ?`, [
    id,
  ]);
  return row ? toCategory(row) : null;
}

/**
 * Categories the form offers for `type` (FR-TXN-03): the active ones, in display order. When
 * editing, `currentId` keeps the transaction's own category selectable even if it was archived
 * since (FR-TXN-07); it is included only if it has the same type.
 */
export async function listCategoriesForPicker(
  db: DbClient,
  type: TransactionType,
  currentId: number | null = null,
): Promise<Category[]> {
  const rows = await db.getAll<CategoryRow>(
    `SELECT ${COLUMNS} FROM categories
     WHERE type = ? AND (is_archived = 0 OR id = ?)
     ORDER BY sort_order, name COLLATE NOCASE, id`,
    [type, currentId],
  );
  return rows.map(toCategory);
}
