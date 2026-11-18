import type { TransactionType } from '@/lib/money';

import type { DbClient } from '../client';

/**
 * Categories table (DATABASE_DESIGN.md §4.1): the reads the transaction form needs (Phase 3
 * task 6) and the writes and look-ups of the category service (Phase 4 task 1). No business
 * rules here — the service decides; the constraints and triggers are the final safeguard.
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

/**
 * Only live rows: a category marked deleted (D-101) is kept for sync but never read. Every query
 * in this file uses it; `softDelete.test.ts` checks each one.
 */
const LIVE = 'deleted_at IS NULL';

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
  const row = await db.getFirst<CategoryRow>(
    `SELECT ${COLUMNS} FROM categories WHERE id = ? AND ${LIVE}`,
    [id],
  );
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
     WHERE ${LIVE} AND type = ? AND (is_archived = 0 OR id = ?)
     ORDER BY sort_order, name COLLATE NOCASE, id`,
    [type, currentId],
  );
  return rows.map(toCategory);
}

/** The active or the archived categories of `type`, in display order (Manage Categories, §5.9). */
export async function listCategories(
  db: DbClient,
  type: TransactionType,
  archived: boolean,
): Promise<Category[]> {
  const rows = await db.getAll<CategoryRow>(
    `SELECT ${COLUMNS} FROM categories
     WHERE ${LIVE} AND type = ? AND is_archived = ?
     ORDER BY sort_order, name COLLATE NOCASE, id`,
    [type, archived ? 1 : 0],
  );
  return rows.map(toCategory);
}

/**
 * Every category, for the history filter (§5.5): expense before income, active before archived,
 * then display order. History keeps archived categories, so they can be filtered too.
 */
export async function listAllCategories(db: DbClient): Promise<Category[]> {
  const rows = await db.getAll<CategoryRow>(
    `SELECT ${COLUMNS} FROM categories
     WHERE ${LIVE}
     ORDER BY type = 'income', is_archived, sort_order, name COLLATE NOCASE, id`,
  );
  return rows.map(toCategory);
}

/** The values of a new custom category, already validated by the service. */
export type NewCategoryValues = {
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
};

/** What an edit may change (FR-CAT-04): never the type. */
export type CategoryDetails = { name: string; icon: string; color: string };

/**
 * Inserts a custom category after every existing one (`sort_order` = highest + 1) and returns
 * its id. One statement, so two inserts can never get the same position.
 */
export async function insertCategory(
  db: DbClient,
  values: NewCategoryValues,
  now: string,
): Promise<number> {
  const result = await db.run(
    `INSERT INTO categories (name, type, icon, color, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM categories), ?, ?)`,
    [values.name, values.type, values.icon, values.color, now, now],
  );
  return result.lastInsertRowId;
}

/** Changes name, icon and colour; returns the number of rows changed (0 = no such live id). */
export async function updateCategoryDetails(
  db: DbClient,
  id: number,
  details: CategoryDetails,
  now: string,
): Promise<number> {
  const result = await db.run(
    `UPDATE categories SET name = ?, icon = ?, color = ?, updated_at = ? WHERE id = ? AND ${LIVE}`,
    [details.name, details.icon, details.color, now, id],
  );
  return result.changes;
}

/** Archives or restores a category; returns the number of rows changed (0 = no such live id). */
export async function setCategoryArchived(
  db: DbClient,
  id: number,
  archived: boolean,
  now: string,
): Promise<number> {
  const result = await db.run(
    `UPDATE categories SET is_archived = ?, updated_at = ? WHERE id = ? AND ${LIVE}`,
    [archived ? 1 : 0, now, id],
  );
  return result.changes;
}

/**
 * A category may be removed for good only if it was never uploaded and no row refers to it, not
 * even one marked deleted — so a foreign key never points to a missing category (D-101).
 */
const REMOVABLE = `synced_rev = 0 AND deleted_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM transactions t WHERE t.category_id = categories.id)
  AND NOT EXISTS (SELECT 1 FROM budgets b WHERE b.category_id = categories.id)`;

/**
 * Deletes a live category (D-101): removed for good when `REMOVABLE`, otherwise marked deleted at
 * `now`. Returns the number of rows affected (0 = no such live id). Run inside a transaction.
 */
export async function deleteCategory(db: DbClient, id: number, now: string): Promise<number> {
  const removed = await db.run(`DELETE FROM categories WHERE id = ? AND ${REMOVABLE}`, [id]);
  if (removed.changes > 0) return removed.changes;
  const marked = await db.run(
    `UPDATE categories SET deleted_at = ?, updated_at = ? WHERE id = ? AND ${LIVE}`,
    [now, now, id],
  );
  return marked.changes;
}

/**
 * Deletes every live custom category (Reset all data, §8.2 step 3) with the same rule as
 * `deleteCategory`; defaults are never deleted. Returns the number of rows affected.
 */
export async function deleteCustomCategories(db: DbClient, now: string): Promise<number> {
  const removed = await db.run(`DELETE FROM categories WHERE is_default = 0 AND ${REMOVABLE}`);
  const marked = await db.run(
    `UPDATE categories SET deleted_at = ?, updated_at = ? WHERE is_default = 0 AND ${LIVE}`,
    [now, now],
  );
  return removed.changes + marked.changes;
}

/**
 * Gives every default a temporary unique name (§8.2 step 4), so restoring the original names
 * cannot collide when one default was renamed to another default's original name.
 */
export async function moveDefaultNamesAside(db: DbClient): Promise<void> {
  await db.run("UPDATE categories SET name = '__reset_' || id WHERE is_default = 1");
}

/** The original values of a default category, found by its permanent key. */
export type DefaultCategoryValues = {
  defaultKey: string;
  name: string;
  icon: string;
  color: string;
  sortOrder: number;
};

/**
 * Restores one default to its original name, icon, colour and position, not archived (§8.2
 * step 5); returns the number of rows changed (0 = no default with this key).
 */
export async function restoreDefaultCategory(
  db: DbClient,
  values: DefaultCategoryValues,
  now: string,
): Promise<number> {
  const result = await db.run(
    `UPDATE categories
     SET name = ?, icon = ?, color = ?, sort_order = ?, is_archived = 0, updated_at = ?
     WHERE default_key = ?`,
    [values.name, values.icon, values.color, values.sortOrder, now, values.defaultKey],
  );
  return result.changes;
}

/** Number of live categories, archived ones included. */
export async function countCategories(db: DbClient): Promise<number> {
  const row = await db.getFirst<{ count: number }>(
    `SELECT COUNT(*) AS count FROM categories WHERE ${LIVE}`,
  );
  return row?.count ?? 0;
}

/**
 * A live category of `type` with the same name ignoring case (FR-CAT-03), archived ones
 * included, other than `exceptId`. Compared with `COLLATE NOCASE` among live rows, exactly like
 * the unique index (D-101), so the service and the database always agree on what a duplicate is.
 */
export async function findCategoryByName(
  db: DbClient,
  type: TransactionType,
  name: string,
  exceptId: number | null = null,
): Promise<Category | null> {
  const row = await db.getFirst<CategoryRow>(
    `SELECT ${COLUMNS} FROM categories
     WHERE ${LIVE} AND type = ? AND name = ? COLLATE NOCASE AND id IS NOT ?
     ORDER BY id LIMIT 1`,
    [type, name, exceptId],
  );
  return row ? toCategory(row) : null;
}

/** How a category is used: deletion is only possible when both are zero (FR-CAT-06, D-53). */
export type CategoryUsage = { transactionCount: number; hasBudgetHistory: boolean };

export async function getCategoryUsage(db: DbClient, id: number): Promise<CategoryUsage> {
  const row = await db.getFirst<{ transaction_count: number; has_budget_history: number }>(
    `SELECT (SELECT COUNT(*) FROM transactions
             WHERE category_id = ? AND deleted_at IS NULL) AS transaction_count,
            EXISTS (SELECT 1 FROM budgets
                    WHERE category_id = ? AND deleted_at IS NULL) AS has_budget_history`,
    [id, id],
  );
  return {
    transactionCount: row?.transaction_count ?? 0,
    hasBudgetHistory: row?.has_budget_history === 1,
  };
}
