import type {
  CloudDocument,
  CloudStore,
  CloudWrite,
  SyncCollection,
} from '@/features/sync/services/syncService';

/**
 * A fake cloud that keeps documents the way Firestore and the security rules do (D-112, D-113): a
 * write is accepted only as the next version, the server stamps each write with an increasing
 * time, and every document is user-owned. Shared by the sync tests.
 */

type Stored = { data: Record<string, unknown>; syncedAtMs: number };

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
    /** Fails the next commit after it was applied — like a reply lost on the way back. */
    loseNextReply: false,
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
        const conflicts: { id: string; current: CloudDocument | null }[] = [];
        for (const write of writes) {
          const existing = collections[name].get(write.id);
          const version = existing ? Number(existing.data.version) : 0;
          // The security rules: create = version 1; update = the next version only.
          if (version === write.baseVersion && write.data.version === version + 1) {
            clock += 10;
            collections[name].set(write.id, { data: { ...write.data }, syncedAtMs: clock });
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
        if (cloud.loseNextReply) {
          cloud.loseNextReply = false;
          throw new Error('offline');
        }
        return { written, conflicts };
      },
      async deleteAll() {
        let count = 0;
        for (const map of Object.values(collections)) {
          count += map.size;
          map.clear();
        }
        return count;
      },
    } satisfies CloudStore,
  };
  return cloud;
}
