import type { DbClient } from '@/db/client';
import { DbError } from '@/db/client';
import { DEFAULT_CATEGORY_UIDS } from '@/db/migrations/002_sync_groundwork';
import {
  findBudgetByKey,
  findCategoryByUid,
  findCategoryRef,
  findLiveCategoryByName,
  findTransactionByUid,
  deleteSyncState,
  getSyncState,
  insertBudgetFromCloud,
  insertCategoryFromCloud,
  insertTransactionFromCloud,
  isCategoryInUse,
  listPendingBudgets,
  listPendingCategories,
  listPendingTransactions,
  listRestorableBudgets,
  listRestorableCategories,
  listRestorableTransactions,
  markChanged,
  markUploaded,
  renameCategory,
  reviveCategory,
  setCloudVersion,
  setSyncState,
  takeCloudCreatedAt,
  updateBudgetFromCloud,
  updateCategoryFromCloud,
  updateTransactionFromCloud,
  type CloudBudgetData,
  type CloudCategoryData,
  type CloudTransactionData,
  type Local,
  type SyncMeta,
  type SyncTable,
} from '@/db/repositories/syncRepository';
import { CATEGORY_NAME_MAX_LENGTH } from '@/constants/limits';
import { deletionStageOf, PROFILE_MARKER_KEYS, type DeletionStage } from '@/db/profileDatabase';
import {
  cloudBudgetSchema,
  cloudCategorySchema,
  cloudTransactionSchema,
  uuidSchema,
} from '@/validation/sync';

/**
 * Cloud sync (FR-SYNC-01 … 04, FR-BAK-01; D-113). SQLite stays the only store the screens read;
 * this service copies changes both ways between it and the user's Firestore documents (D-112).
 *
 * - **Download first, then upload**, per collection in reference order (categories, budgets,
 *   transactions), so a transaction never arrives before its category.
 * - **Versions, not clocks, detect conflicts:** every document has a `version`; an upload writes
 *   the next version inside a Firestore transaction, and the security rules accept only that, so
 *   a write based on an old copy is never applied. Nothing is uploaded twice.
 * - **The conflict rule** (when both this phone and the cloud changed a record since they last
 *   agreed): a live edit wins over a deletion, so nothing is lost by a delete on another phone;
 *   otherwise the later `updatedAt` wins, the cloud on a tie. Every conflict is counted and
 *   reported, never silent.
 * - **Duplicates:** two phones can create the same category name; the one with the larger id is
 *   renamed "Name (2)" on every phone alike. A budget is one document per category and month, so
 *   two phones' budgets for the same month are the same document.
 * - **Never a loop:** each run downloads once and uploads at most `MAX_UPLOAD_ROUNDS` times.
 * - **Held rows** (`local_only = 1`, D-122) never leave the phone and are never changed by a
 *   download: the cloud's copy is left as it is, and counted as `held`.
 */

/** Collections in reference order: categories before what refers to them. */
export const SYNC_COLLECTIONS = ['categories', 'budgets', 'transactions'] as const;
export type SyncCollection = (typeof SYNC_COLLECTIONS)[number];

/**
 * Account deletion goes the other way (D-123): what refers to a category goes first, so a
 * deletion that stops part-way never leaves a transaction or budget without its category.
 */
export const ACCOUNT_DELETION_ORDER = ['transactions', 'budgets', 'categories'] as const;

/** A downloaded document: its id, its fields (with `version`) and when the server wrote it. */
export type CloudDocument = { id: string; data: Record<string, unknown>; syncedAtMs: number };

/** One upload: the document's new fields, written only if the cloud is still at `baseVersion`. */
export type CloudWrite = { id: string; baseVersion: number; data: Record<string, unknown> };

/** Written ids, and for each refused one the document now in the cloud (`null`: none). */
export type CommitResult = {
  written: string[];
  /** Written ids whose document kept the cloud's `createdAt` instead of this phone's (D-134). */
  keptCreatedAt: { id: string; createdAt: string }[];
  conflicts: { id: string; current: CloudDocument | null }[];
};

/** The cloud side, so the engine is tested without the network (`firestoreCloudStore.ts`). */
export interface CloudStore {
  /** Every document of `collection` the server wrote after `afterMs`, oldest first. */
  pull(collection: SyncCollection, afterMs: number): Promise<CloudDocument[]>;
  /** Writes in one transaction those whose cloud version is still `baseVersion`. */
  commit(collection: SyncCollection, writes: CloudWrite[]): Promise<CommitResult>;
  /**
   * Deletes every document of the signed-in user (account deletion, D-114) in
   * `ACCOUNT_DELETION_ORDER`, each collection until a read finds it empty; returns how many it
   * deleted, so a call that returns 0 found the cloud empty (D-123).
   */
  deleteAll(): Promise<number>;
}

export type SyncSummary = {
  downloaded: number;
  uploaded: number;
  /** Records changed on both sides; settled by the conflict rule. */
  conflicts: number;
  /** Downloaded documents that could not be saved (invalid, or a missing category). */
  skipped: number;
  /** Downloaded documents not applied because this phone holds that record (D-122). */
  held: number;
};

/** Downloads re-read this much before the last cursor, in case of clock skew between writes. */
export const CURSOR_OVERLAP_MS = 60_000;
const MAX_UPLOAD_ROUNDS = 3;
const COMMIT_SIZE = 100;
const APPLY_CHUNK = 200;

export const SYNC_STATE = {
  account: 'account_uid',
  lastSyncedAt: 'last_synced_at',
  cursor: (collection: SyncCollection) => `cursor:${collection}`,
} as const;

const TABLE: Record<SyncCollection, SyncTable> = {
  categories: 'categories',
  budgets: 'budgets',
  transactions: 'transactions',
};

/** The document id of a budget: its category's id (or `overall`) and month (D-113). */
export function budgetDocId(categoryUid: string | null, month: string): string {
  return `${categoryUid ?? 'overall'}_${month}`;
}

// --- Account --------------------------------------------------------------------------------

export type AccountClaim = 'ok' | 'otherAccount';

/**
 * The phone's data belongs to the first account that syncs it (D-114). Another account may not
 * sync it — that would copy one person's money records into someone else's cloud.
 */
export async function claimSyncAccount(db: DbClient, uid: string): Promise<AccountClaim> {
  const owner = await getSyncState(db, SYNC_STATE.account);
  if (owner === null) {
    await setSyncState(db, SYNC_STATE.account, uid);
    return 'ok';
  }
  return owner === uid ? 'ok' : 'otherAccount';
}

/** When the phone last finished a sync (ISO time), or `null`. */
export async function getLastSyncedAt(db: DbClient): Promise<string | null> {
  return getSyncState(db, SYNC_STATE.lastSyncedAt);
}

// --- Account deletion markers (D-122, D-123) --------------------------------------------------

/**
 * The account was deleted: its database keeps every row and its owner, and is never opened
 * again (D-122). It is not turned into guest data.
 */
export async function markAccountDeleted(db: DbClient, now: string): Promise<void> {
  await db.withTransaction(async (tx) => {
    await setSyncState(tx, PROFILE_MARKER_KEYS.deletedAt, now);
    await deleteSyncState(tx, PROFILE_MARKER_KEYS.deletionStartedAt);
    await deleteSyncState(tx, PROFILE_MARKER_KEYS.deletionStage);
  });
}

/** The stage of an unfinished account deletion, or `null` (D-123). Nothing syncs while set. */
export async function getAccountDeletionStage(db: DbClient): Promise<DeletionStage | null> {
  return deletionStageOf(
    await getSyncState(db, PROFILE_MARKER_KEYS.deletionStartedAt),
    await getSyncState(db, PROFILE_MARKER_KEYS.deletionStage),
  );
}

/**
 * Saves how far the deletion got, before the step it names starts (D-123); the first stage also
 * records when the deletion started. Opening the database or signing in never clears it.
 */
export async function setAccountDeletionStage(
  db: DbClient,
  stage: DeletionStage,
  now: string,
): Promise<void> {
  await db.withTransaction(async (tx) => {
    if ((await getSyncState(tx, PROFILE_MARKER_KEYS.deletionStartedAt)) === null) {
      await setSyncState(tx, PROFILE_MARKER_KEYS.deletionStartedAt, now);
    }
    await setSyncState(tx, PROFILE_MARKER_KEYS.deletionStage, stage);
  });
}

/** The user kept the account and its cloud copy was restored (D-123): the markers go. */
export async function clearAccountDeletion(db: DbClient): Promise<void> {
  await db.withTransaction(async (tx) => {
    await deleteSyncState(tx, PROFILE_MARKER_KEYS.deletionStartedAt);
    await deleteSyncState(tx, PROFILE_MARKER_KEYS.deletionStage);
  });
}

// --- The conflict rule ----------------------------------------------------------------------

export type Decision = 'ignore' | 'take' | 'keep';

type Side = { updatedAt: string; deletedAt: string | null };

/**
 * What to do with a downloaded version of a record this phone already has: `ignore` it (not
 * newer than what the phone has seen), `take` it, or `keep` the phone's own change.
 * `seeded`: the row is one of the 13 default categories, which every phone creates itself.
 * `sameContent`: the cloud's fields equal the phone's.
 *
 * A document deleted and created again (account deletion, D-123) starts over at version 1. The
 * rules accept only the next version, so a version below the one this phone last saw — or the
 * same version with other fields, on a row with no change waiting here — can only be a new
 * history. It is settled by `updatedAt` alone, the cloud on a tie: a deletion sets `updatedAt`,
 * so a later deletion is not undone and a later edit is not lost.
 */
export function decide(
  meta: SyncMeta,
  local: Side,
  cloud: Side & { version: number },
  seeded = false,
  sameContent = true,
): Decision {
  const pending = meta.changeRev > meta.syncedRev;
  const recreated =
    cloud.version < meta.cloudVersion ||
    (!pending && cloud.version === meta.cloudVersion && !sameContent);
  if (recreated) return cloud.updatedAt >= local.updatedAt ? 'take' : 'keep';
  if (cloud.version <= meta.cloudVersion) return 'ignore';
  if (meta.changeRev <= meta.syncedRev) return 'take';
  // A default this phone seeded and never changed or uploaded: the cloud's copy wins, so a fresh
  // phone does not undo a rename made on another one.
  if (seeded && meta.syncedRev === 0 && meta.cloudVersion === 0 && meta.changeRev === 1) {
    return 'take';
  }
  const localDeleted = local.deletedAt !== null;
  const cloudDeleted = cloud.deletedAt !== null;
  if (localDeleted !== cloudDeleted) return localDeleted ? 'take' : 'keep';
  return cloud.updatedAt >= local.updatedAt ? 'take' : 'keep';
}

// --- Applying downloaded documents -----------------------------------------------------------

/** Whether a local record and a downloaded one have the same fields (`decide`'s `sameContent`). */
function sameFields<T extends object>(local: T, cloud: T): boolean {
  const a = local as Record<string, unknown>;
  const b = cloud as Record<string, unknown>;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((key) => a[key] === b[key]);
}

/**
 * The phone's copy wins: the next upload builds on `cloudVersion`, and is marked changed so that
 * it is uploaded at all (a row with no change waiting won against a recreated document, D-123).
 * The row takes the cloud's `createdAt`: an update may not change it (D-134).
 */
async function keepLocal(
  db: DbClient,
  table: SyncTable,
  meta: SyncMeta,
  cloudVersion: number,
  cloudCreatedAt: string,
): Promise<void> {
  await markChanged(db, table, meta.id, cloudVersion, cloudCreatedAt);
}

type Outcome = 'applied' | 'ignored' | 'conflict' | 'invalid' | 'waiting' | 'held';

/** A name not used by another live category of `type`: "Rent (2)", "Rent (3)" … within 30 chars. */
async function freeName(db: DbClient, type: 'income' | 'expense', name: string, uid: string) {
  for (let n = 2; ; n += 1) {
    const suffix = ` (${n})`;
    const candidate = `${name.slice(0, CATEGORY_NAME_MAX_LENGTH - suffix.length).trimEnd()}${suffix}`;
    if (!(await findLiveCategoryByName(db, type, candidate, uid))) return candidate;
  }
}

async function applyCategory(db: DbClient, doc: CloudDocument, now: string): Promise<Outcome> {
  const parsed = cloudCategorySchema.safeParse(doc.data);
  if (!parsed.success || !uuidSchema.safeParse(doc.id).success) return 'invalid';
  const cloud = parsed.data;
  if (
    cloud.isDefault &&
    cloud.defaultKey !== null &&
    DEFAULT_CATEGORY_UIDS[cloud.defaultKey] !== doc.id
  ) {
    return 'invalid';
  }
  const data: CloudCategoryData = {
    uid: doc.id,
    name: cloud.name,
    type: cloud.type,
    icon: cloud.icon,
    color: cloud.color,
    isDefault: cloud.isDefault,
    defaultKey: cloud.defaultKey,
    isArchived: cloud.isArchived,
    sortOrder: cloud.sortOrder,
    createdAt: cloud.createdAt,
    updatedAt: cloud.updatedAt,
    deletedAt: cloud.deletedAt,
  };
  const local = await findCategoryByUid(db, doc.id);
  if (local?.meta.localOnly) return 'held';
  if (local && local.data.type !== data.type) return 'invalid';

  let decision: Decision = 'take';
  if (local) {
    decision = decide(
      local.meta,
      local.data,
      cloud,
      local.data.isDefault,
      sameFields(local.data, data),
    );
    if (decision === 'ignore') return 'ignored';
    if (decision === 'keep') {
      await keepLocal(db, 'categories', local.meta, cloud.version, cloud.createdAt);
      return 'conflict';
    }
    // A deletion is not applied while live rows here still use the category: it stays, and is
    // uploaded again as live (a live edit wins over a deletion).
    if (data.deletedAt !== null && local.data.deletedAt === null) {
      if (await isCategoryInUse(db, local.meta.id)) {
        await markChanged(db, 'categories', local.meta.id, cloud.version, cloud.createdAt);
        return 'conflict';
      }
    }
  }

  // Same name as another live category of the same type: the larger id is renamed, the same way
  // on every phone, so the phones agree. A held category is never renamed: the incoming one is.
  let pending = false;
  if (data.deletedAt === null) {
    const clash = await findLiveCategoryByName(db, data.type, data.name, data.uid);
    if (clash) {
      if (data.uid > clash.uid || clash.localOnly) {
        data.name = await freeName(db, data.type, data.name, data.uid);
        pending = true;
      } else {
        await renameCategory(
          db,
          clash.id,
          await freeName(db, data.type, data.name, clash.uid),
          now,
        );
      }
    }
  }

  const wasPending = local !== null && local.meta.changeRev > local.meta.syncedRev;
  if (local) await updateCategoryFromCloud(db, local.meta.id, data, cloud.version, pending);
  else await insertCategoryFromCloud(db, data, cloud.version, pending);
  return wasPending ? 'conflict' : 'applied';
}

/**
 * The local category a downloaded row refers to; brought back if it was deleted here. `'held'`
 * when it is a held category deleted here: a held row is never changed (D-122).
 */
async function categoryFor(
  db: DbClient,
  uid: string,
  live: boolean,
  now: string,
): Promise<number | null | 'held'> {
  const ref = await findCategoryRef(db, uid);
  if (!ref) return null;
  if (live && ref.deleted) {
    if (ref.localOnly) return 'held';
    await reviveCategory(db, ref.id, now);
  }
  return ref.id;
}

async function applyTransaction(db: DbClient, doc: CloudDocument, now: string): Promise<Outcome> {
  const parsed = cloudTransactionSchema.safeParse(doc.data);
  if (!parsed.success || !uuidSchema.safeParse(doc.id).success) return 'invalid';
  const cloud = parsed.data;
  const data: CloudTransactionData = {
    uid: doc.id,
    type: cloud.type,
    amountMinor: cloud.amountMinor,
    categoryUid: cloud.categoryUid,
    date: cloud.date,
    note: cloud.note,
    createdAt: cloud.createdAt,
    updatedAt: cloud.updatedAt,
    deletedAt: cloud.deletedAt,
  };
  const local = await findTransactionByUid(db, doc.id);
  if (local?.meta.localOnly) return 'held';
  if (!local && data.deletedAt !== null) return 'ignored';
  const decision = local
    ? decide(local.meta, local.data, cloud, false, sameFields(local.data, data))
    : 'take';
  if (decision === 'ignore') return 'ignored';
  if (local && decision === 'keep') {
    await keepLocal(db, 'transactions', local.meta, cloud.version, cloud.createdAt);
    return 'conflict';
  }
  const categoryId = await categoryFor(db, data.categoryUid, data.deletedAt === null, now);
  if (categoryId === null) return 'waiting';
  if (categoryId === 'held') return 'held';
  if (local) await updateTransactionFromCloud(db, local.meta.id, data, categoryId, cloud.version);
  else await insertTransactionFromCloud(db, data, categoryId, cloud.version);
  return local && local.meta.changeRev > local.meta.syncedRev ? 'conflict' : 'applied';
}

async function applyBudget(db: DbClient, doc: CloudDocument, now: string): Promise<Outcome> {
  const parsed = cloudBudgetSchema.safeParse(doc.data);
  if (!parsed.success) return 'invalid';
  const cloud = parsed.data;
  if (doc.id !== budgetDocId(cloud.categoryUid, cloud.effectiveMonth)) return 'invalid';
  const data: CloudBudgetData = {
    categoryUid: cloud.categoryUid,
    effectiveMonth: cloud.effectiveMonth,
    amountMinor: cloud.amountMinor,
    createdAt: cloud.createdAt,
    updatedAt: cloud.updatedAt,
    deletedAt: cloud.deletedAt,
  };
  let categoryId: number | null = null;
  if (data.categoryUid !== null) {
    const found = await categoryFor(db, data.categoryUid, data.deletedAt === null, now);
    if (found === null) return 'waiting';
    if (found === 'held') return 'held';
    categoryId = found;
  }
  const local = await findBudgetByKey(db, categoryId, data.effectiveMonth);
  if (local?.meta.localOnly) return 'held';
  if (!local && data.deletedAt !== null) return 'ignored';
  const decision = local
    ? decide(local.meta, local.data, cloud, false, sameFields(local.data, data))
    : 'take';
  if (decision === 'ignore') return 'ignored';
  if (local && decision === 'keep') {
    await keepLocal(db, 'budgets', local.meta, cloud.version, cloud.createdAt);
    return 'conflict';
  }
  if (local) await updateBudgetFromCloud(db, local.meta.id, data, cloud.version);
  else await insertBudgetFromCloud(db, data, categoryId, cloud.version);
  return local && local.meta.changeRev > local.meta.syncedRev ? 'conflict' : 'applied';
}

const APPLY: Record<
  SyncCollection,
  (db: DbClient, doc: CloudDocument, now: string) => Promise<Outcome>
> = {
  categories: applyCategory,
  budgets: applyBudget,
  transactions: applyTransaction,
};

/** Applies one document; a constraint the row breaks (e.g. a category of the wrong type) skips it. */
async function applySafely(
  db: DbClient,
  collection: SyncCollection,
  doc: CloudDocument,
  now: string,
): Promise<Outcome> {
  try {
    return await APPLY[collection](db, doc, now);
  } catch (error) {
    if (error instanceof DbError && error.code !== 'UNKNOWN') return 'invalid';
    throw error;
  }
}

// --- Downloads and uploads -------------------------------------------------------------------

function newSummary(): SyncSummary {
  return { downloaded: 0, uploaded: 0, conflicts: 0, skipped: 0, held: 0 };
}

function count(summary: SyncSummary, outcome: Outcome): void {
  if (outcome === 'applied') summary.downloaded += 1;
  else if (outcome === 'conflict') summary.conflicts += 1;
  else if (outcome === 'invalid' || outcome === 'waiting') summary.skipped += 1;
  else if (outcome === 'held') summary.held += 1;
}

async function download(
  db: DbClient,
  store: CloudStore,
  collection: SyncCollection,
  summary: SyncSummary,
  now: () => string,
): Promise<void> {
  const cursorKey = SYNC_STATE.cursor(collection);
  const cursor = Number(await getSyncState(db, cursorKey)) || 0;
  const docs = await store.pull(collection, Math.max(0, cursor - CURSOR_OVERLAP_MS));
  if (docs.length === 0) return;

  // A row whose category has not arrived yet waits: the cursor stops before it, so the next sync
  // reads it again. Every other document moves the cursor on.
  let waitingFrom: number | null = null;
  for (let start = 0; start < docs.length; start += APPLY_CHUNK) {
    const chunk = docs.slice(start, start + APPLY_CHUNK);
    await db.withTransaction(async (tx) => {
      for (const doc of chunk) {
        const outcome = await applySafely(tx, collection, doc, now());
        count(summary, outcome);
        if (outcome === 'waiting' && waitingFrom === null) waitingFrom = doc.syncedAtMs;
      }
    });
  }
  const newest = Math.max(cursor, ...docs.map((doc) => doc.syncedAtMs));
  const next = waitingFrom === null ? newest : Math.min(newest, waitingFrom - 1);
  await setSyncState(db, cursorKey, String(next));
}

type Pending = { meta: SyncMeta; id: string; data: Record<string, unknown> };

type RowLists = {
  categories: (db: DbClient) => Promise<Local<CloudCategoryData>[]>;
  transactions: (db: DbClient) => Promise<Local<CloudTransactionData>[]>;
  budgets: (db: DbClient) => Promise<Local<CloudBudgetData>[]>;
};

/** Rows of `collection` from `lists`, as documents: their id and fields. */
async function documentsFor(
  db: DbClient,
  collection: SyncCollection,
  lists: RowLists,
): Promise<Pending[]> {
  if (collection === 'categories') {
    return (await lists.categories(db)).map(({ meta, data }) => {
      const { uid, ...fields } = data;
      return { meta, id: uid, data: fields };
    });
  }
  if (collection === 'transactions') {
    return (await lists.transactions(db)).map(({ meta, data }) => {
      const { uid, ...fields } = data;
      return { meta, id: uid, data: fields };
    });
  }
  return (await lists.budgets(db)).map(({ meta, data }) => ({
    meta,
    id: budgetDocId(data.categoryUid, data.effectiveMonth),
    data: { ...data },
  }));
}

const PENDING: RowLists = {
  categories: listPendingCategories,
  transactions: listPendingTransactions,
  budgets: listPendingBudgets,
};

const RESTORABLE: RowLists = {
  categories: listRestorableCategories,
  transactions: listRestorableTransactions,
  budgets: listRestorableBudgets,
};

function pendingFor(db: DbClient, collection: SyncCollection): Promise<Pending[]> {
  return documentsFor(db, collection, PENDING);
}

/**
 * Uploaded rows whose document kept the cloud's `createdAt` take it too (D-134), so the phone
 * agrees with the cloud. Runs after `markUploaded`. Repairs a row that already differed.
 */
async function takeKeptCreatedAt(
  tx: DbClient,
  collection: SyncCollection,
  result: CommitResult,
  byId: Map<string, Pending>,
): Promise<void> {
  for (const { id, createdAt } of result.keptCreatedAt) {
    const row = byId.get(id);
    if (row) await takeCloudCreatedAt(tx, TABLE[collection], row.meta.id, createdAt);
  }
}

/** Uploads pending rows; returns whether any conflict needs another round. */
async function upload(
  db: DbClient,
  store: CloudStore,
  collection: SyncCollection,
  summary: SyncSummary,
  now: () => string,
): Promise<boolean> {
  const pending = await pendingFor(db, collection);
  let conflicts = false;
  for (let start = 0; start < pending.length; start += COMMIT_SIZE) {
    const chunk = pending.slice(start, start + COMMIT_SIZE);
    const writes = chunk.map((row) => ({
      id: row.id,
      baseVersion: row.meta.cloudVersion,
      data: { ...row.data, version: row.meta.cloudVersion + 1 },
    }));
    const result = await store.commit(collection, writes);
    const byId = new Map(chunk.map((row) => [row.id, row]));
    await db.withTransaction(async (tx) => {
      for (const id of result.written) {
        const row = byId.get(id);
        if (!row) continue;
        await markUploaded(
          tx,
          TABLE[collection],
          row.meta.id,
          row.meta.changeRev,
          row.meta.cloudVersion + 1,
        );
        summary.uploaded += 1;
      }
      await takeKeptCreatedAt(tx, collection, result, byId);
      for (const { id, current } of result.conflicts) {
        const row = byId.get(id);
        if (!row) continue;
        conflicts = true;
        if (current === null) {
          // The document is gone from the cloud: the next round creates it again.
          await setCloudVersion(tx, TABLE[collection], row.meta.id, 0);
        } else {
          count(summary, await applySafely(tx, collection, current, now()));
        }
      }
    });
  }
  return conflicts;
}

/**
 * One full sync: download every collection, then upload what changed here (repeating only to
 * settle conflicts found during the upload). Network errors are thrown; what was already saved
 * stays saved, and the next sync continues from there.
 */
export async function syncNow(
  db: DbClient,
  store: CloudStore,
  now: () => string = () => new Date().toISOString(),
): Promise<SyncSummary> {
  const summary = newSummary();
  for (const collection of SYNC_COLLECTIONS) {
    await download(db, store, collection, summary, now);
  }
  await uploadAll(db, store, summary, now);
  await setSyncState(db, SYNC_STATE.lastSyncedAt, now());
  return summary;
}

/** Uploads what changed here, repeating only to settle conflicts found meanwhile. */
async function uploadAll(
  db: DbClient,
  store: CloudStore,
  summary: SyncSummary,
  now: () => string,
): Promise<void> {
  for (let round = 0; round < MAX_UPLOAD_ROUNDS; round += 1) {
    let again = false;
    for (const collection of SYNC_COLLECTIONS) {
      if (await upload(db, store, collection, summary, now)) again = true;
    }
    if (!again) break;
  }
}

// --- Restoring the cloud copy (D-123) -----------------------------------------------------------

/**
 * Creates the documents of `collection` that are missing from the cloud for rows the phone counts
 * as uploaded. Every write has base version 0, which the rules accept only as a create, so a
 * document that is there is never overwritten: it comes back as a conflict and is applied like a
 * download (`decide`, recreated documents included).
 */
async function fillGaps(
  db: DbClient,
  store: CloudStore,
  collection: SyncCollection,
  summary: SyncSummary,
  now: () => string,
): Promise<void> {
  const rows = await documentsFor(db, collection, RESTORABLE);
  for (let start = 0; start < rows.length; start += COMMIT_SIZE) {
    const chunk = rows.slice(start, start + COMMIT_SIZE);
    const result = await store.commit(
      collection,
      chunk.map((row) => ({ id: row.id, baseVersion: 0, data: { ...row.data, version: 1 } })),
    );
    const byId = new Map(chunk.map((row) => [row.id, row]));
    await db.withTransaction(async (tx) => {
      for (const id of result.written) {
        const row = byId.get(id);
        if (!row) continue;
        // `synced_rev` only ever grows, so a change made meanwhile still waits to upload.
        await markUploaded(tx, TABLE[collection], row.meta.id, row.meta.changeRev, 1);
        summary.uploaded += 1;
      }
      await takeKeptCreatedAt(tx, collection, result, byId);
      for (const { current } of result.conflicts) {
        if (current) count(summary, await applySafely(tx, collection, current, now()));
      }
    });
  }
}

/**
 * "Keep my account" after an unfinished account deletion (D-123): makes the cloud copy complete
 * again without forgetting what the phone knows about it.
 *
 * 1. A normal download: other phones' edits and deletions arrive the usual way.
 * 2. Every live row with no change waiting, not held, is created where its document is missing.
 * 3. A normal upload of the changes waiting here.
 *
 * Nothing resets `synced_rev`, `cloud_version` or the download position, and no deletion marker is
 * removed: a deleted record is never uploaded as live, and deleting a record later still leaves a
 * marker for the other phones. It can run again after any stop and changes nothing the second time.
 * The caller holds the sync gate and clears the deletion markers afterwards.
 */
export async function restoreCloudCopy(
  db: DbClient,
  store: CloudStore,
  now: () => string = () => new Date().toISOString(),
): Promise<SyncSummary> {
  const summary = newSummary();
  for (const collection of SYNC_COLLECTIONS) {
    await download(db, store, collection, summary, now);
  }
  // Categories first: a transaction's category is in the cloud before it.
  for (const collection of SYNC_COLLECTIONS) {
    await fillGaps(db, store, collection, summary, now);
  }
  await uploadAll(db, store, summary, now);
  await setSyncState(db, SYNC_STATE.lastSyncedAt, now());
  return summary;
}
