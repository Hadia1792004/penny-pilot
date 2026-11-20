import type { TransactionType } from '@/lib/money';

import type { DbClient } from '../client';

/**
 * Cloud sync bookkeeping (D-113, DATABASE_DESIGN.md §8.4, §8.5): the rows waiting to be uploaded,
 * the rows a download writes, and the per-phone sync state. Parameterised SQL only; the sync
 * service decides what to write. Rows are matched to cloud documents by `uid` (categories,
 * transactions) or by category and month (budgets — one document per budget key, D-113).
 *
 * A row written from the cloud gets `change_rev = synced_rev = old change_rev + 1` in the same
 * statement, so the change-counting trigger does not fire and the row is not uploaded again.
 */

export type SyncTable = 'categories' | 'transactions' | 'budgets';

/** Where a row stands against the cloud. */
export type SyncMeta = {
  id: number;
  changeRev: number;
  syncedRev: number;
  cloudVersion: number;
};

export type CloudCategoryData = {
  uid: string;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  isDefault: boolean;
  defaultKey: string | null;
  isArchived: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type CloudTransactionData = {
  uid: string;
  type: TransactionType;
  amountMinor: number;
  categoryUid: string;
  date: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type CloudBudgetData = {
  /** `null` = the overall budget. */
  categoryUid: string | null;
  effectiveMonth: string;
  amountMinor: number | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type Local<T> = { meta: SyncMeta; data: T };

const META = 'id, change_rev AS changeRev, synced_rev AS syncedRev, cloud_version AS cloudVersion';

type CategoryRow = SyncMeta & {
  uid: string;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  is_default: number;
  default_key: string | null;
  is_archived: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

const CATEGORY_SELECT = `SELECT ${META}, uid, name, type, icon, color, is_default, default_key,
  is_archived, sort_order, created_at, updated_at, deleted_at FROM categories`;

function toCategory(row: CategoryRow): Local<CloudCategoryData> {
  return {
    meta: metaOf(row),
    data: {
      uid: row.uid,
      name: row.name,
      type: row.type,
      icon: row.icon,
      color: row.color,
      isDefault: row.is_default === 1,
      defaultKey: row.default_key,
      isArchived: row.is_archived === 1,
      sortOrder: row.sort_order,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
    },
  };
}

type TransactionRow = SyncMeta & {
  uid: string;
  type: TransactionType;
  amount_minor: number;
  category_uid: string;
  date: string;
  note: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

const TRANSACTION_SELECT = `SELECT t.id, t.change_rev AS changeRev, t.synced_rev AS syncedRev,
  t.cloud_version AS cloudVersion, t.uid, t.type, t.amount_minor, c.uid AS category_uid, t.date,
  t.note, t.created_at, t.updated_at, t.deleted_at
  FROM transactions t JOIN categories c ON c.id = t.category_id`;

function toTransaction(row: TransactionRow): Local<CloudTransactionData> {
  return {
    meta: metaOf(row),
    data: {
      uid: row.uid,
      type: row.type,
      amountMinor: row.amount_minor,
      categoryUid: row.category_uid,
      date: row.date,
      note: row.note,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
    },
  };
}

type BudgetRow = SyncMeta & {
  category_uid: string | null;
  effective_month: string;
  amount_minor: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

const BUDGET_SELECT = `SELECT b.id, b.change_rev AS changeRev, b.synced_rev AS syncedRev,
  b.cloud_version AS cloudVersion, c.uid AS category_uid, b.effective_month, b.amount_minor,
  b.created_at, b.updated_at, b.deleted_at
  FROM budgets b LEFT JOIN categories c ON c.id = b.category_id`;

function toBudget(row: BudgetRow): Local<CloudBudgetData> {
  return {
    meta: metaOf(row),
    data: {
      categoryUid: row.category_uid,
      effectiveMonth: row.effective_month,
      amountMinor: row.amount_minor,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
    },
  };
}

function metaOf(row: SyncMeta): SyncMeta {
  return {
    id: row.id,
    changeRev: row.changeRev,
    syncedRev: row.syncedRev,
    cloudVersion: row.cloudVersion,
  };
}

// --- Uploads ----------------------------------------------------------------------------------

/** Categories changed since their last upload, live or marked deleted, oldest first. */
export async function listPendingCategories(db: DbClient): Promise<Local<CloudCategoryData>[]> {
  const rows = await db.getAll<CategoryRow>(
    `${CATEGORY_SELECT} WHERE change_rev > synced_rev ORDER BY id`,
  );
  return rows.map(toCategory);
}

export async function listPendingTransactions(
  db: DbClient,
): Promise<Local<CloudTransactionData>[]> {
  const rows = await db.getAll<TransactionRow>(
    `${TRANSACTION_SELECT} WHERE t.change_rev > t.synced_rev ORDER BY t.id`,
  );
  return rows.map(toTransaction);
}

export async function listPendingBudgets(db: DbClient): Promise<Local<CloudBudgetData>[]> {
  const rows = await db.getAll<BudgetRow>(
    `${BUDGET_SELECT} WHERE b.change_rev > b.synced_rev ORDER BY b.id`,
  );
  return rows.map(toBudget);
}

/** Whether any row is waiting to be uploaded (a cheap check before an automatic sync). */
export async function hasPendingChanges(db: DbClient): Promise<boolean> {
  const row = await db.getFirst<{ pending: number }>(
    `SELECT EXISTS (SELECT 1 FROM categories WHERE change_rev > synced_rev)
         OR EXISTS (SELECT 1 FROM transactions WHERE change_rev > synced_rev)
         OR EXISTS (SELECT 1 FROM budgets WHERE change_rev > synced_rev) AS pending`,
  );
  return row?.pending === 1;
}

/**
 * Records a confirmed upload: the cloud now has `cloudVersion`, made from `changeRev`. If the row
 * changed again meanwhile it stays pending, with the right base version for the next upload.
 */
export async function markUploaded(
  db: DbClient,
  table: SyncTable,
  id: number,
  changeRev: number,
  cloudVersion: number,
): Promise<void> {
  await db.run(
    `UPDATE ${table} SET synced_rev = MAX(synced_rev, ?), cloud_version = ? WHERE id = ?`,
    [changeRev, cloudVersion, id],
  );
}

/** Keeps the local change after a conflict: the next upload builds on the cloud's version. */
export async function setCloudVersion(
  db: DbClient,
  table: SyncTable,
  id: number,
  cloudVersion: number,
): Promise<void> {
  await db.run(`UPDATE ${table} SET cloud_version = ? WHERE id = ?`, [cloudVersion, id]);
}

/** Marks a row as changed (it will be uploaded), recording the cloud version it builds on. */
export async function markChanged(
  db: DbClient,
  table: SyncTable,
  id: number,
  cloudVersion: number,
): Promise<void> {
  await db.run(
    `UPDATE ${table} SET change_rev = MAX(change_rev, synced_rev) + 1, cloud_version = ?
     WHERE id = ?`,
    [cloudVersion, id],
  );
}

// --- Looking up local rows for downloaded documents ---------------------------------------------

export async function findCategoryByUid(
  db: DbClient,
  uid: string,
): Promise<Local<CloudCategoryData> | null> {
  const row = await db.getFirst<CategoryRow>(`${CATEGORY_SELECT} WHERE uid = ?`, [uid]);
  return row ? toCategory(row) : null;
}

export async function findTransactionByUid(
  db: DbClient,
  uid: string,
): Promise<Local<CloudTransactionData> | null> {
  const row = await db.getFirst<TransactionRow>(`${TRANSACTION_SELECT} WHERE t.uid = ?`, [uid]);
  return row ? toTransaction(row) : null;
}

/** The budget record for a category (or the overall budget) and month, deleted ones included. */
export async function findBudgetByKey(
  db: DbClient,
  categoryId: number | null,
  month: string,
): Promise<Local<CloudBudgetData> | null> {
  const row = await db.getFirst<BudgetRow>(
    `${BUDGET_SELECT} WHERE b.category_id IS ? AND b.effective_month = ?`,
    [categoryId, month],
  );
  return row ? toBudget(row) : null;
}

/** A category's local id, type and whether it is marked deleted; `null` when unknown here. */
export async function findCategoryRef(
  db: DbClient,
  uid: string,
): Promise<{ id: number; type: TransactionType; deleted: boolean } | null> {
  const row = await db.getFirst<{ id: number; type: TransactionType; deleted: number }>(
    'SELECT id, type, deleted_at IS NOT NULL AS deleted FROM categories WHERE uid = ?',
    [uid],
  );
  return row ? { id: row.id, type: row.type, deleted: row.deleted === 1 } : null;
}

/** A live category of `type` with this name (ignoring case), other than `exceptUid`. */
export async function findLiveCategoryByName(
  db: DbClient,
  type: TransactionType,
  name: string,
  exceptUid: string,
): Promise<{ id: number; uid: string } | null> {
  return db.getFirst<{ id: number; uid: string }>(
    `SELECT id, uid FROM categories
     WHERE type = ? AND name = ? COLLATE NOCASE AND uid <> ? AND deleted_at IS NULL LIMIT 1`,
    [type, name, exceptUid],
  );
}

/** Whether live transactions or budgets still use a category (so its deletion is not applied). */
export async function isCategoryInUse(db: DbClient, categoryId: number): Promise<boolean> {
  const row = await db.getFirst<{ used: number }>(
    `SELECT EXISTS (SELECT 1 FROM transactions WHERE category_id = ? AND deleted_at IS NULL)
         OR EXISTS (SELECT 1 FROM budgets WHERE category_id = ? AND deleted_at IS NULL) AS used`,
    [categoryId, categoryId],
  );
  return row?.used === 1;
}

// --- Writing downloaded documents ---------------------------------------------------------------

/**
 * Inserts a category from the cloud. `pending` keeps it waiting for upload (a renamed name clash,
 * D-113); otherwise it counts as synced.
 */
export async function insertCategoryFromCloud(
  db: DbClient,
  data: CloudCategoryData,
  cloudVersion: number,
  pending = false,
): Promise<void> {
  await db.run(
    `INSERT INTO categories (uid, name, type, icon, color, is_default, default_key, is_archived,
       sort_order, created_at, updated_at, deleted_at, change_rev, synced_rev, cloud_version)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    [
      data.uid,
      data.name,
      data.type,
      data.icon,
      data.color,
      data.isDefault ? 1 : 0,
      data.defaultKey,
      data.isArchived ? 1 : 0,
      data.sortOrder,
      data.createdAt,
      data.updatedAt,
      data.deletedAt,
      pending ? 2 : 1,
      cloudVersion,
    ],
  );
}

/** Replaces a category's values with the cloud's (type and default key never change). */
export async function updateCategoryFromCloud(
  db: DbClient,
  id: number,
  data: CloudCategoryData,
  cloudVersion: number,
  pending = false,
): Promise<void> {
  await db.run(
    `UPDATE categories
     SET name = ?, icon = ?, color = ?, is_archived = ?, sort_order = ?, created_at = ?,
         updated_at = ?, deleted_at = ?, change_rev = change_rev + ?, synced_rev = change_rev + 1,
         cloud_version = ?
     WHERE id = ?`,
    [
      data.name,
      data.icon,
      data.color,
      data.isArchived ? 1 : 0,
      data.sortOrder,
      data.createdAt,
      data.updatedAt,
      data.deletedAt,
      pending ? 2 : 1,
      cloudVersion,
      id,
    ],
  );
}

/** Renames a local category to settle a name clash; the rename is uploaded like any change. */
export async function renameCategory(
  db: DbClient,
  id: number,
  name: string,
  now: string,
): Promise<void> {
  await db.run('UPDATE categories SET name = ?, updated_at = ? WHERE id = ?', [name, now, id]);
}

/** Brings back a category marked deleted, because a live row from the cloud still uses it. */
export async function reviveCategory(db: DbClient, id: number, now: string): Promise<void> {
  await db.run(
    'UPDATE categories SET deleted_at = NULL, updated_at = ? WHERE id = ? AND deleted_at IS NOT NULL',
    [now, id],
  );
}

export async function insertTransactionFromCloud(
  db: DbClient,
  data: CloudTransactionData,
  categoryId: number,
  cloudVersion: number,
): Promise<void> {
  await db.run(
    `INSERT INTO transactions (uid, type, amount_minor, category_id, date, note, created_at,
       updated_at, deleted_at, change_rev, synced_rev, cloud_version)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`,
    [
      data.uid,
      data.type,
      data.amountMinor,
      categoryId,
      data.date,
      data.note,
      data.createdAt,
      data.updatedAt,
      data.deletedAt,
      cloudVersion,
    ],
  );
}

export async function updateTransactionFromCloud(
  db: DbClient,
  id: number,
  data: CloudTransactionData,
  categoryId: number,
  cloudVersion: number,
): Promise<void> {
  await db.run(
    `UPDATE transactions
     SET type = ?, amount_minor = ?, category_id = ?, date = ?, note = ?, created_at = ?,
         updated_at = ?, deleted_at = ?, change_rev = change_rev + 1, synced_rev = change_rev + 1,
         cloud_version = ?
     WHERE id = ?`,
    [
      data.type,
      data.amountMinor,
      categoryId,
      data.date,
      data.note,
      data.createdAt,
      data.updatedAt,
      data.deletedAt,
      cloudVersion,
      id,
    ],
  );
}

export async function insertBudgetFromCloud(
  db: DbClient,
  data: CloudBudgetData,
  categoryId: number | null,
  cloudVersion: number,
): Promise<void> {
  await db.run(
    `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at,
       deleted_at, change_rev, synced_rev, cloud_version)
     VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?)`,
    [
      categoryId,
      data.effectiveMonth,
      data.amountMinor,
      data.createdAt,
      data.updatedAt,
      data.deletedAt,
      cloudVersion,
    ],
  );
}

export async function updateBudgetFromCloud(
  db: DbClient,
  id: number,
  data: CloudBudgetData,
  cloudVersion: number,
): Promise<void> {
  await db.run(
    `UPDATE budgets
     SET amount_minor = ?, created_at = ?, updated_at = ?, deleted_at = ?,
         change_rev = change_rev + 1, synced_rev = change_rev + 1, cloud_version = ?
     WHERE id = ?`,
    [data.amountMinor, data.createdAt, data.updatedAt, data.deletedAt, cloudVersion, id],
  );
}

// --- Per-phone sync state -------------------------------------------------------------------------

export async function getSyncState(db: DbClient, key: string): Promise<string | null> {
  const row = await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [
    key,
  ]);
  return row?.value ?? null;
}

export async function setSyncState(db: DbClient, key: string, value: string): Promise<void> {
  await db.run(
    `INSERT INTO sync_state (key, value) VALUES (?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    [key, value],
  );
}

/**
 * Detaches this phone's data from the cloud account (after the account is deleted, D-114): the
 * rows marked deleted are removed for good (nothing will upload them), every other row counts as
 * never uploaded, and the sync state is cleared — so the data stays on the phone and could be
 * uploaded to another account later. Run inside a transaction.
 */
export async function detachFromCloud(db: DbClient): Promise<void> {
  await db.run('DELETE FROM transactions WHERE deleted_at IS NOT NULL');
  await db.run('DELETE FROM budgets WHERE deleted_at IS NOT NULL');
  await db.run(
    `DELETE FROM categories WHERE deleted_at IS NOT NULL AND is_default = 0
       AND NOT EXISTS (SELECT 1 FROM transactions t WHERE t.category_id = categories.id)
       AND NOT EXISTS (SELECT 1 FROM budgets b WHERE b.category_id = categories.id)`,
  );
  for (const table of ['categories', 'transactions', 'budgets'] as const) {
    await db.run(`UPDATE ${table} SET synced_rev = 0, cloud_version = 0`);
  }
  await db.run('DELETE FROM sync_state');
}
