import type { TransactionType } from '@/lib/money';

import type { DbClient } from '../client';
import { PROFILE_MARKER_KEYS, type ProfileMarkers } from '../profileDatabase';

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
  /** Held on this phone (D-122): never uploaded, never overwritten by a download. */
  localOnly: boolean;
};

/** `SyncMeta` as SQLite returns it (`local_only` is 0 or 1). */
type MetaRow = Omit<SyncMeta, 'localOnly'> & { localOnly: number };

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

const META =
  'id, change_rev AS changeRev, synced_rev AS syncedRev, cloud_version AS cloudVersion, local_only AS localOnly';

type CategoryRow = MetaRow & {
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

type TransactionRow = MetaRow & {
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
  t.cloud_version AS cloudVersion, t.local_only AS localOnly, t.uid, t.type, t.amount_minor, c.uid AS category_uid, t.date,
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

type BudgetRow = MetaRow & {
  category_uid: string | null;
  effective_month: string;
  amount_minor: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

const BUDGET_SELECT = `SELECT b.id, b.change_rev AS changeRev, b.synced_rev AS syncedRev,
  b.cloud_version AS cloudVersion, b.local_only AS localOnly, c.uid AS category_uid, b.effective_month, b.amount_minor,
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

function metaOf(row: MetaRow): SyncMeta {
  return {
    id: row.id,
    changeRev: row.changeRev,
    syncedRev: row.syncedRev,
    cloudVersion: row.cloudVersion,
    localOnly: row.localOnly === 1,
  };
}

// --- Uploads ----------------------------------------------------------------------------------
//
// Held rows (`local_only = 1`, D-122) are never uploaded, nor a deletion marker of one. Nor is a
// transaction or budget in a held **custom** category: its category is not in the cloud. A held
// default category does not block: every phone and the cloud have it under its fixed id.

/** A transaction's or budget's category (`c`) does not keep it on the phone. */
const CATEGORY_NOT_HELD = '(c.local_only = 0 OR c.is_default = 1)';

/** Categories changed since their last upload, live or marked deleted, oldest first. */
export async function listPendingCategories(db: DbClient): Promise<Local<CloudCategoryData>[]> {
  const rows = await db.getAll<CategoryRow>(
    `${CATEGORY_SELECT} WHERE change_rev > synced_rev AND local_only = 0 ORDER BY id`,
  );
  return rows.map(toCategory);
}

export async function listPendingTransactions(
  db: DbClient,
): Promise<Local<CloudTransactionData>[]> {
  const rows = await db.getAll<TransactionRow>(
    `${TRANSACTION_SELECT}
     WHERE t.change_rev > t.synced_rev AND t.local_only = 0 AND ${CATEGORY_NOT_HELD}
     ORDER BY t.id`,
  );
  return rows.map(toTransaction);
}

export async function listPendingBudgets(db: DbClient): Promise<Local<CloudBudgetData>[]> {
  const rows = await db.getAll<BudgetRow>(
    `${BUDGET_SELECT}
     WHERE b.change_rev > b.synced_rev AND b.local_only = 0
       AND (c.id IS NULL OR ${CATEGORY_NOT_HELD})
     ORDER BY b.id`,
  );
  return rows.map(toBudget);
}

/** Whether any row is waiting to be uploaded (a cheap check before an automatic sync). */
export async function hasPendingChanges(db: DbClient): Promise<boolean> {
  const row = await db.getFirst<{ pending: number }>(
    `SELECT EXISTS (SELECT 1 FROM categories WHERE change_rev > synced_rev AND local_only = 0)
         OR EXISTS (SELECT 1 FROM transactions t JOIN categories c ON c.id = t.category_id
                    WHERE t.change_rev > t.synced_rev AND t.local_only = 0
                      AND ${CATEGORY_NOT_HELD})
         OR EXISTS (SELECT 1 FROM budgets b LEFT JOIN categories c ON c.id = b.category_id
                    WHERE b.change_rev > b.synced_rev AND b.local_only = 0
                      AND (c.id IS NULL OR ${CATEGORY_NOT_HELD})) AS pending`,
  );
  return row?.pending === 1;
}

// --- Restoring the cloud copy (D-123) ---------------------------------------------------------
//
// Live rows with no change waiting, not held: the phone counts each as being in the cloud, so the
// restore after an unfinished account deletion creates the ones whose document is missing. Rows
// marked deleted are never listed, so a deleted record is never uploaded as live.

export async function listRestorableCategories(db: DbClient): Promise<Local<CloudCategoryData>[]> {
  const rows = await db.getAll<CategoryRow>(
    `${CATEGORY_SELECT}
     WHERE change_rev <= synced_rev AND local_only = 0 AND deleted_at IS NULL ORDER BY id`,
  );
  return rows.map(toCategory);
}

export async function listRestorableTransactions(
  db: DbClient,
): Promise<Local<CloudTransactionData>[]> {
  const rows = await db.getAll<TransactionRow>(
    `${TRANSACTION_SELECT}
     WHERE t.change_rev <= t.synced_rev AND t.local_only = 0 AND t.deleted_at IS NULL
       AND ${CATEGORY_NOT_HELD}
     ORDER BY t.id`,
  );
  return rows.map(toTransaction);
}

export async function listRestorableBudgets(db: DbClient): Promise<Local<CloudBudgetData>[]> {
  const rows = await db.getAll<BudgetRow>(
    `${BUDGET_SELECT}
     WHERE b.change_rev <= b.synced_rev AND b.local_only = 0 AND b.deleted_at IS NULL
       AND (c.id IS NULL OR ${CATEGORY_NOT_HELD})
     ORDER BY b.id`,
  );
  return rows.map(toBudget);
}

/**
 * How many records stay on this phone only (D-122): live held rows, and live rows in a held
 * custom category. Shown in Settings; none of them is ever uploaded.
 */
export async function countRecordsKeptOnPhone(db: DbClient): Promise<number> {
  const row = await db.getFirst<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM categories WHERE local_only = 1 AND deleted_at IS NULL)
          + (SELECT COUNT(*) FROM transactions t JOIN categories c ON c.id = t.category_id
             WHERE t.deleted_at IS NULL AND (t.local_only = 1 OR NOT ${CATEGORY_NOT_HELD}))
          + (SELECT COUNT(*) FROM budgets b LEFT JOIN categories c ON c.id = b.category_id
             WHERE b.deleted_at IS NULL
               AND (b.local_only = 1 OR (c.id IS NOT NULL AND NOT ${CATEGORY_NOT_HELD}))) AS n`,
  );
  return row?.n ?? 0;
}

/**
 * Whether changes to a record stay on this phone (D-122): it is held, or it is in a held custom
 * category; and whether a copy of it may be in the cloud (uploaded once).
 */
export type HeldStatus = { keptOnPhone: boolean; inCloud: boolean };

export async function getTransactionHeldStatus(db: DbClient, id: number): Promise<HeldStatus> {
  const row = await db.getFirst<{ kept: number; inCloud: number }>(
    `SELECT (t.local_only = 1 OR NOT ${CATEGORY_NOT_HELD}) AS kept,
            (t.synced_rev > 0 OR t.cloud_version > 0) AS inCloud
     FROM transactions t JOIN categories c ON c.id = t.category_id WHERE t.id = ?`,
    [id],
  );
  return { keptOnPhone: row?.kept === 1, inCloud: row?.inCloud === 1 };
}

export async function getCategoryHeldStatus(db: DbClient, id: number): Promise<HeldStatus> {
  const row = await db.getFirst<{ kept: number; inCloud: number }>(
    `SELECT local_only AS kept, (synced_rev > 0 OR cloud_version > 0) AS inCloud
     FROM categories WHERE id = ?`,
    [id],
  );
  return { keptOnPhone: row?.kept === 1, inCloud: row?.inCloud === 1 };
}

/** The budget record a change to `categoryId` (or the overall budget) in `month` would write. */
export async function getBudgetHeldStatus(
  db: DbClient,
  categoryId: number | null,
  month: string,
): Promise<HeldStatus> {
  const row = await db.getFirst<{ kept: number; inCloud: number }>(
    `SELECT EXISTS (SELECT 1 FROM budgets WHERE category_id IS ? AND effective_month = ?
                      AND local_only = 1)
         OR EXISTS (SELECT 1 FROM categories WHERE id = ? AND local_only = 1 AND is_default = 0)
              AS kept,
            EXISTS (SELECT 1 FROM budgets WHERE category_id IS ? AND effective_month = ?
                      AND (synced_rev > 0 OR cloud_version > 0)) AS inCloud`,
    [categoryId, month, categoryId, categoryId, month],
  );
  return { keptOnPhone: row?.kept === 1, inCloud: row?.inCloud === 1 };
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

/**
 * Marks a row as changed (it will be uploaded), recording the cloud version it builds on and the
 * cloud document's `createdAt`, which the rules never let an update change (D-134).
 */
export async function markChanged(
  db: DbClient,
  table: SyncTable,
  id: number,
  cloudVersion: number,
  createdAt: string,
): Promise<void> {
  await db.run(
    `UPDATE ${table} SET change_rev = MAX(change_rev, synced_rev) + 1, cloud_version = ?,
       created_at = ?
     WHERE id = ?`,
    [cloudVersion, createdAt, id],
  );
}

/**
 * Takes the `createdAt` the cloud document kept on an upload (D-134), without counting it as a
 * change: `change_rev` is set in the same statement, so the change-counting trigger does not fire,
 * and a change made during the upload still waits to upload.
 */
export async function takeCloudCreatedAt(
  db: DbClient,
  table: SyncTable,
  id: number,
  createdAt: string,
): Promise<void> {
  await db.run(
    `UPDATE ${table}
     SET created_at = ?, change_rev = change_rev + 1,
         synced_rev = CASE WHEN synced_rev = change_rev THEN change_rev + 1 ELSE synced_rev END
     WHERE id = ?`,
    [createdAt, id],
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

/**
 * A category's local id, type, whether it is marked deleted and whether it is held (D-122);
 * `null` when unknown here.
 */
export async function findCategoryRef(
  db: DbClient,
  uid: string,
): Promise<{ id: number; type: TransactionType; deleted: boolean; localOnly: boolean } | null> {
  const row = await db.getFirst<{
    id: number;
    type: TransactionType;
    deleted: number;
    localOnly: number;
  }>(
    `SELECT id, type, deleted_at IS NOT NULL AS deleted, local_only AS localOnly
     FROM categories WHERE uid = ?`,
    [uid],
  );
  return row
    ? { id: row.id, type: row.type, deleted: row.deleted === 1, localOnly: row.localOnly === 1 }
    : null;
}

/**
 * A live category of `type` with this name (ignoring case), other than `exceptUid`, and whether
 * it is held (D-122).
 */
export async function findLiveCategoryByName(
  db: DbClient,
  type: TransactionType,
  name: string,
  exceptUid: string,
): Promise<{ id: number; uid: string; localOnly: boolean } | null> {
  const row = await db.getFirst<{ id: number; uid: string; localOnly: number }>(
    `SELECT id, uid, local_only AS localOnly FROM categories
     WHERE type = ? AND name = ? COLLATE NOCASE AND uid <> ? AND deleted_at IS NULL LIMIT 1`,
    [type, name, exceptUid],
  );
  return row ? { id: row.id, uid: row.uid, localOnly: row.localOnly === 1 } : null;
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

/**
 * Whom the file belongs to and whether that account was deleted (D-122). Read-only, and safe on
 * a file of any version: before migration 3 there is no `sync_state`, so no markers.
 */
export async function getProfileMarkers(db: DbClient): Promise<ProfileMarkers> {
  const table = await db.getFirst<{ present: number }>(
    "SELECT 1 AS present FROM sqlite_master WHERE type = 'table' AND name = 'sync_state'",
  );
  if (!table) return { accountUid: null, deletedAt: null, deletionStartedAt: null };
  const rows = await db.getAll<{ key: string; value: string }>(
    'SELECT key, value FROM sync_state WHERE key IN (?, ?, ?)',
    [
      PROFILE_MARKER_KEYS.accountUid,
      PROFILE_MARKER_KEYS.deletedAt,
      PROFILE_MARKER_KEYS.deletionStartedAt,
    ],
  );
  const value = (key: string) => rows.find((row) => row.key === key)?.value ?? null;
  return {
    accountUid: value(PROFILE_MARKER_KEYS.accountUid),
    deletedAt: value(PROFILE_MARKER_KEYS.deletedAt),
    deletionStartedAt: value(PROFILE_MARKER_KEYS.deletionStartedAt),
  };
}

export async function setSyncState(db: DbClient, key: string, value: string): Promise<void> {
  await db.run(
    `INSERT INTO sync_state (key, value) VALUES (?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    [key, value],
  );
}

export async function deleteSyncState(db: DbClient, key: string): Promise<void> {
  await db.run('DELETE FROM sync_state WHERE key = ?', [key]);
}
