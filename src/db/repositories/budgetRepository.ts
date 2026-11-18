import type { MonthKey } from '@/lib/dates';

import type { DbClient } from '../client';

/**
 * Budgets table (DATABASE_DESIGN.md §4.3) — effective-dated records (§5.3, D-16): a row is
 * written only when a budget changes, and the limit for a month is the latest record on or before
 * it. `amount_minor = NULL` is a removal marker; every read here reports it as `null` ("no
 * budget"), like a missing record (§5.3.1). Parameterised SQL only; the service decides which
 * month may be written (BR-06), the constraints and triggers are the final safeguard.
 */

/** One budget's record for a month; `categoryId` null = overall, `amountMinor` null = removed. */
export type BudgetRecordValues = {
  categoryId: number | null;
  month: MonthKey;
  amountMinor: number | null;
};

/** A category budget in effect for a month, with what a row shows of its category. */
export type CategoryBudgetItem = {
  categoryId: number;
  limitMinor: number;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  /** A past month can show a category archived since (§5.4). */
  categoryArchived: boolean;
};

type CategoryBudgetRow = {
  category_id: number;
  amount_minor: number;
  name: string;
  icon: string;
  color: string;
  is_archived: number;
};

// Two fixed statements: the overall and category records have different partial unique indexes
// (§8), so the conflict target differs. A second change in the same month overwrites the record,
// and brings it back if Reset had marked it deleted (D-101).
const UPSERT_OVERALL = `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
VALUES (NULL, ?, ?, ?, ?)
ON CONFLICT (effective_month) WHERE category_id IS NULL
DO UPDATE SET amount_minor = excluded.amount_minor, updated_at = excluded.updated_at,
  deleted_at = NULL`;

const UPSERT_CATEGORY = `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
VALUES (?, ?, ?, ?, ?)
ON CONFLICT (category_id, effective_month) WHERE category_id IS NOT NULL
DO UPDATE SET amount_minor = excluded.amount_minor, updated_at = excluded.updated_at,
  deleted_at = NULL`;

/** Writes the month's record for one budget: a limit, or a removal marker (§5.3). */
export async function upsertBudgetRecord(
  db: DbClient,
  values: BudgetRecordValues,
  now: string,
): Promise<void> {
  if (values.categoryId === null) {
    await db.run(UPSERT_OVERALL, [values.month, values.amountMinor, now, now]);
  } else {
    await db.run(UPSERT_CATEGORY, [values.categoryId, values.month, values.amountMinor, now, now]);
  }
}

/**
 * Deletes every live budget record, history included (Reset all data, §8.2 step 2): removed for
 * good if never uploaded, otherwise marked deleted at `now` (D-101). Runs before custom
 * categories are deleted: `budgets.category_id` is `ON DELETE RESTRICT` (D-53).
 */
export async function deleteAllBudgets(db: DbClient, now: string): Promise<number> {
  const removed = await db.run('DELETE FROM budgets WHERE synced_rev = 0 AND deleted_at IS NULL');
  const marked = await db.run(
    'UPDATE budgets SET deleted_at = ?, updated_at = ? WHERE deleted_at IS NULL',
    [now, now],
  );
  return removed.changes + marked.changes;
}

/** The overall limit in effect for `month`; `null` when there is none (BR-04, §8.1). */
export async function getOverallLimit(db: DbClient, month: MonthKey): Promise<number | null> {
  const row = await db.getFirst<{ amount_minor: number | null }>(
    `SELECT amount_minor FROM budgets
     WHERE deleted_at IS NULL AND category_id IS NULL AND effective_month <= ?
     ORDER BY effective_month DESC LIMIT 1`,
    [month],
  );
  return row?.amount_minor ?? null;
}

/** One category's limit in effect for `month`; `null` when there is none (BR-04). */
export async function getCategoryLimit(
  db: DbClient,
  categoryId: number,
  month: MonthKey,
): Promise<number | null> {
  const row = await db.getFirst<{ amount_minor: number | null }>(
    `SELECT amount_minor FROM budgets
     WHERE deleted_at IS NULL AND category_id = ? AND effective_month <= ?
     ORDER BY effective_month DESC LIMIT 1`,
    [categoryId, month],
  );
  return row?.amount_minor ?? null;
}

/**
 * Every category budget in effect for `month` (§8.1; removal markers excluded), in the Manage
 * Categories order.
 */
export async function listCategoryBudgets(
  db: DbClient,
  month: MonthKey,
): Promise<CategoryBudgetItem[]> {
  const rows = await db.getAll<CategoryBudgetRow>(
    `SELECT b.category_id, b.amount_minor, c.name, c.icon, c.color, c.is_archived
     FROM budgets b JOIN categories c ON c.id = b.category_id
     WHERE b.deleted_at IS NULL AND b.category_id IS NOT NULL
       AND b.effective_month = (SELECT MAX(b2.effective_month) FROM budgets b2
                                WHERE b2.category_id = b.category_id
                                  AND b2.deleted_at IS NULL
                                  AND b2.effective_month <= ?)
       AND b.amount_minor IS NOT NULL
     ORDER BY c.sort_order, c.name COLLATE NOCASE, c.id`,
    [month],
  );
  return rows.map((row) => ({
    categoryId: row.category_id,
    limitMinor: row.amount_minor,
    categoryName: row.name,
    categoryIcon: row.icon,
    categoryColor: row.color,
    categoryArchived: row.is_archived === 1,
  }));
}
