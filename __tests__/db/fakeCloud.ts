import { SyncError } from '@/features/sync/services/syncErrors';
import {
  ACCOUNT_DELETION_ORDER,
  type CloudDocument,
  type CloudStore,
  type CloudWrite,
  type SyncCollection,
} from '@/features/sync/services/syncService';

/**
 * A fake cloud that keeps documents the way Firestore and the security rules do (D-112, D-113): a
 * write is accepted only as the next version, the server stamps each write with an increasing
 * time, and every document is user-owned. Like the Firestore adapter, an update keeps the cloud's
 * `createdAt` and reports it (D-134); like the rules, a commit that would still change a field
 * an update may not change is refused as a whole. Shared by the sync tests.
 */

type Stored = { data: Record<string, unknown>; syncedAtMs: number };

/** The fields `firestore.rules` lets no update change, per collection. */
const UNCHANGEABLE: Record<SyncCollection, string[]> = {
  categories: ['type', 'isDefault', 'defaultKey', 'createdAt'],
  budgets: ['createdAt'],
  transactions: ['createdAt'],
};

export function fakeCloud() {
  const collections: Record<SyncCollection, Map<string, Stored>> = {
    categories: new Map(),
    budgets: new Map(),
    transactions: new Map(),
  };
  let clock = 1_000_000;
  const cloud = {
    collections,
    online: true,
    commits: 0,
    /** Updates whose `createdAt` the adapter replaced with the cloud's (D-134). */
    keptCreatedAt: 0,
    /** Fails the next commit after it was applied — like a reply lost on the way back. */
    loseNextReply: false,
    /** `deleteAll` stops as if the connection were lost after deleting this many documents. */
    failDeletesAfter: null as number | null,
    /** Runs after `deleteAll` has emptied each collection — another phone writing meanwhile. */
    duringDelete: null as ((collection: SyncCollection) => Promise<void>) | null,
    deleteCalls: 0,
    store: {
      async pull(name: SyncCollection, afterMs: number): Promise<CloudDocument[]> {
        if (!cloud.online) throw new Error('offline');
        return [...collections[name].entries()]
          .filter(([, stored]) => stored.syncedAtMs > afterMs)
          .sort((a, b) => a[1].syncedAtMs - b[1].syncedAtMs)
          .map(([id, stored]) => ({ id, data: { ...stored.data }, syncedAtMs: stored.syncedAtMs }));
      },
      async commit(name: SyncCollection, writes: CloudWrite[]) {
        if (!cloud.online) throw new Error('offline');
        cloud.commits += 1;
        const written: string[] = [];
        const keptCreatedAt: { id: string; createdAt: string }[] = [];
        const conflicts: { id: string; current: CloudDocument | null }[] = [];
        const accepted: [string, Record<string, unknown>][] = [];
        for (const write of writes) {
          const existing = collections[name].get(write.id);
          const version = existing ? Number(existing.data.version) : 0;
          // The security rules: create = version 1; update = the next version only.
          if (version === write.baseVersion && write.data.version === version + 1) {
            const data = { ...write.data };
            const cloudCreatedAt = existing?.data.createdAt;
            if (typeof cloudCreatedAt === 'string' && cloudCreatedAt !== data.createdAt) {
              data.createdAt = cloudCreatedAt;
              keptCreatedAt.push({ id: write.id, createdAt: cloudCreatedAt });
            }
            // The rules refuse the whole commit if one update changes a protected field.
            if (existing && UNCHANGEABLE[name].some((key) => data[key] !== existing.data[key])) {
              throw new SyncError('denied');
            }
            accepted.push([write.id, data]);
            written.push(write.id);
          } else {
            conflicts.push({
              id: write.id,
              current: existing
                ? { id: write.id, data: { ...existing.data }, syncedAtMs: existing.syncedAtMs }
                : null,
            });
          }
        }
        for (const [id, data] of accepted) {
          clock += 10;
          collections[name].set(id, { data, syncedAtMs: clock });
        }
        cloud.keptCreatedAt += keptCreatedAt.length;
        if (cloud.loseNextReply) {
          cloud.loseNextReply = false;
          throw new Error('offline');
        }
        return { written, keptCreatedAt, conflicts };
      },
      async deleteAll() {
        if (!cloud.online) throw new SyncError('offline');
        cloud.deleteCalls += 1;
        let count = 0;
        // Like the Firestore adapter: in deletion order, each collection until it is empty (D-123).
        for (const name of ACCOUNT_DELETION_ORDER) {
          for (const id of [...collections[name].keys()]) {
            if (cloud.failDeletesAfter !== null && count >= cloud.failDeletesAfter) {
              cloud.failDeletesAfter = null;
              throw new SyncError('offline');
            }
            collections[name].delete(id);
            count += 1;
          }
          if (cloud.duringDelete) await cloud.duringDelete(name);
        }
        return count;
      },
    } satisfies CloudStore,
  };
  return cloud;
}
