import {
  collection,
  doc,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  Timestamp,
  where,
  writeBatch,
  type DocumentSnapshot,
  type Firestore,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';

import { SyncError, syncFailureOf } from './syncErrors';
import {
  ACCOUNT_DELETION_ORDER,
  type CloudDocument,
  type CloudStore,
  type CommitResult,
  type SyncCollection,
} from './syncService';

/**
 * The cloud side of the sync on Cloud Firestore (D-112, D-113): the user's documents at
 * `users/{uid}/{collection}/{id}`. Every read goes to the server (`getDocsFromServer`) and every
 * upload is a transaction, so nothing waits in an offline queue and a write based on an old copy
 * is never applied. Every call has a time limit: a phone without a connection gets "offline"
 * instead of waiting.
 */

export const SYNC_TIMEOUT_MS = 30_000;
const PAGE_SIZE = 300;
const DELETE_BATCH = 400;

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new SyncError('offline')), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(new SyncError(syncFailureOf(error)));
      },
    );
  });
}

/** A document as the engine sees it: `syncedAt` becomes milliseconds, everything else stays. */
function toCloudDocument(snapshot: DocumentSnapshot): CloudDocument | null {
  const raw = snapshot.data();
  if (!raw) return null;
  const { syncedAt, ...data } = raw;
  return {
    id: snapshot.id,
    data,
    syncedAtMs: syncedAt instanceof Timestamp ? syncedAt.toMillis() : 0,
  };
}

export function createFirestoreCloudStore(
  firestore: Firestore,
  uid: string,
  timeoutMs: number = SYNC_TIMEOUT_MS,
): CloudStore {
  const collectionRef = (name: SyncCollection) => collection(firestore, 'users', uid, name);

  return {
    async pull(name, afterMs) {
      const docs: CloudDocument[] = [];
      let last: QueryDocumentSnapshot | null = null;
      for (;;) {
        const base = [
          where('syncedAt', '>', Timestamp.fromMillis(afterMs)),
          orderBy('syncedAt'),
          limit(PAGE_SIZE),
        ] as const;
        const page: QuerySnapshot = await withTimeout(
          getDocsFromServer(
            last
              ? query(collectionRef(name), ...base, startAfter(last))
              : query(collectionRef(name), ...base),
          ),
          timeoutMs,
        );
        for (const snapshot of page.docs) {
          const cloudDoc = toCloudDocument(snapshot);
          if (cloudDoc) docs.push(cloudDoc);
        }
        if (page.docs.length < PAGE_SIZE) return docs;
        last = page.docs[page.docs.length - 1] ?? null;
      }
    },

    async commit(name, writes) {
      return withTimeout(
        runTransaction(firestore, async (transaction): Promise<CommitResult> => {
          const refs = writes.map((write) => doc(collectionRef(name), write.id));
          const snapshots = await Promise.all(refs.map((ref) => transaction.get(ref)));
          const result: CommitResult = { written: [], keptCreatedAt: [], conflicts: [] };
          writes.forEach((write, index) => {
            const ref = refs[index];
            const snapshot = snapshots[index];
            if (!ref || !snapshot) return;
            const version = snapshot.exists() ? Number(snapshot.get('version')) : 0;
            if (version === write.baseVersion) {
              // The rules never let an update change `createdAt` (D-134): keep the cloud's.
              const data = { ...write.data };
              const cloudCreatedAt: unknown = snapshot.exists() ? snapshot.get('createdAt') : null;
              if (typeof cloudCreatedAt === 'string' && cloudCreatedAt !== data.createdAt) {
                data.createdAt = cloudCreatedAt;
                result.keptCreatedAt.push({ id: write.id, createdAt: cloudCreatedAt });
              }
              transaction.set(ref, { ...data, syncedAt: serverTimestamp() });
              result.written.push(write.id);
            } else {
              result.conflicts.push({ id: write.id, current: toCloudDocument(snapshot) });
            }
          });
          return result;
        }),
        timeoutMs,
      );
    },

    async deleteAll() {
      let deleted = 0;
      // Transactions, budgets, then categories (D-123); each until a read finds it empty.
      for (const name of ACCOUNT_DELETION_ORDER) {
        for (;;) {
          const page: QuerySnapshot = await withTimeout(
            getDocsFromServer(query(collectionRef(name), limit(DELETE_BATCH))),
            timeoutMs,
          );
          if (page.empty) break;
          const batch = writeBatch(firestore);
          for (const snapshot of page.docs) batch.delete(snapshot.ref);
          await withTimeout(batch.commit(), timeoutMs);
          deleted += page.docs.length;
        }
      }
      return deleted;
    },
  };
}
