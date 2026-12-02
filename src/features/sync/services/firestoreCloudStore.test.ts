import { FirebaseError } from 'firebase/app';
import type { Firestore } from 'firebase/firestore';

import { createFirestoreCloudStore } from './firestoreCloudStore';
import { SyncError, syncFailureOf } from './syncErrors';

/**
 * The Firestore adapter (D-112, D-113) on a fake of the Firestore calls it uses: the paths, the
 * paging, the version check inside the transaction, the server time stamp, deletion in batches,
 * the time limit, and that Firebase's own errors never pass through.
 */

type FakeDoc = { id: string; data: Record<string, unknown> };

const mockState: {
  pages: FakeDoc[][];
  queries: unknown[][];
  existing: Map<string, Record<string, unknown>>;
  sets: { path: string; data: Record<string, unknown> }[];
  deleted: string[];
  fail: unknown;
  hang: boolean;
} = { pages: [], queries: [], existing: new Map(), sets: [], deleted: [], fail: null, hang: false };

jest.mock('firebase/firestore', () => {
  class Timestamp {
    value: number;
    constructor(value: number) {
      this.value = value;
    }
    static fromMillis(value: number) {
      return new Timestamp(value);
    }
    toMillis() {
      return this.value;
    }
  }
  const snapshot = (doc: { id: string; data: Record<string, unknown> } | null, path: string) => ({
    id: path.split('/').pop(),
    ref: { path },
    exists: () => doc !== null,
    data: () => doc?.data,
    get: (field: string) => doc?.data[field],
  });
  const run = async <T>(work: () => T): Promise<T> => {
    if (mockState.hang) return new Promise<T>(() => {});
    if (mockState.fail) throw mockState.fail;
    return work();
  };
  return {
    Timestamp,
    collection: (_db: unknown, ...segments: string[]) => ({ path: segments.join('/') }),
    doc: (parent: { path: string }, id: string) => ({ path: `${parent.path}/${id}` }),
    where: (...args: unknown[]) => ['where', ...args],
    orderBy: (field: string) => ['orderBy', field],
    limit: (count: number) => ['limit', count],
    startAfter: (snap: { id: string }) => ['startAfter', snap.id],
    query: (ref: { path: string }, ...parts: unknown[]) => ({ path: ref.path, parts }),
    serverTimestamp: () => 'SERVER_TIME',
    getDocsFromServer: (q: { path: string; parts: unknown[] }) =>
      run(() => {
        mockState.queries.push(q.parts);
        const page = mockState.pages.shift() ?? [];
        const docs = page.map((d) => snapshot(d, `${q.path}/${d.id}`));
        return { docs, empty: docs.length === 0 };
      }),
    runTransaction: (_db: unknown, work: (tx: unknown) => Promise<unknown>) =>
      run(() =>
        work({
          get: async (ref: { path: string }) => {
            const data = mockState.existing.get(ref.path);
            return snapshot(data ? { id: ref.path, data } : null, ref.path);
          },
          set: (ref: { path: string }, data: Record<string, unknown>) => {
            mockState.sets.push({ path: ref.path, data });
          },
        }),
      ),
    writeBatch: () => {
      const paths: string[] = [];
      return {
        delete: (ref: { path: string }) => paths.push(ref.path),
        commit: () => run(() => void mockState.deleted.push(...paths)),
      };
    },
  };
});

const { Timestamp } = jest.requireMock<{
  Timestamp: { fromMillis(ms: number): { toMillis(): number } };
}>('firebase/firestore');

const firestore = {} as Firestore;
const store = () => createFirestoreCloudStore(firestore, 'uid-1', 50);

beforeEach(() => {
  mockState.pages = [];
  mockState.queries = [];
  mockState.existing = new Map();
  mockState.sets = [];
  mockState.deleted = [];
  mockState.fail = null;
  mockState.hang = false;
});

describe('pull', () => {
  it("reads the user's collection after a time, page by page, and turns syncedAt into ms", async () => {
    const full = Array.from({ length: 300 }, (_, i) => ({
      id: `d${i}`,
      data: { version: 1, syncedAt: Timestamp.fromMillis(1000 + i) },
    }));
    mockState.pages = [
      full,
      [{ id: 'last', data: { version: 2, syncedAt: Timestamp.fromMillis(9999) } }],
    ];

    const docs = await store().pull('transactions', 500);

    expect(docs).toHaveLength(301);
    expect(docs[0]).toEqual({ id: 'd0', data: { version: 1 }, syncedAtMs: 1000 });
    expect(docs[300]).toEqual({ id: 'last', data: { version: 2 }, syncedAtMs: 9999 });
    expect(mockState.queries[0]?.[0]).toEqual([
      'where',
      'syncedAt',
      '>',
      Timestamp.fromMillis(500),
    ]);
    expect(mockState.queries[1]?.at(-1)).toEqual(['startAfter', 'd299']);
  });
});

describe('commit', () => {
  it('writes only where the cloud is still at the base version, with the server time', async () => {
    mockState.existing.set('users/uid-1/categories/a', { version: 1 });
    mockState.existing.set('users/uid-1/categories/b', {
      version: 3,
      syncedAt: Timestamp.fromMillis(7),
    });

    const result = await store().commit('categories', [
      { id: 'a', baseVersion: 1, data: { name: 'A', version: 2 } },
      { id: 'b', baseVersion: 1, data: { name: 'B', version: 2 } },
      { id: 'c', baseVersion: 0, data: { name: 'C', version: 1 } },
      { id: 'gone', baseVersion: 4, data: { name: 'D', version: 5 } },
    ]);

    expect(result.written).toEqual(['a', 'c']);
    expect(result.conflicts).toEqual([
      { id: 'b', current: { id: 'b', data: { version: 3 }, syncedAtMs: 7 } },
      { id: 'gone', current: null },
    ]);
    expect(mockState.sets).toEqual([
      {
        path: 'users/uid-1/categories/a',
        data: { name: 'A', version: 2, syncedAt: 'SERVER_TIME' },
      },
      {
        path: 'users/uid-1/categories/c',
        data: { name: 'C', version: 1, syncedAt: 'SERVER_TIME' },
      },
    ]);
    expect(result.keptCreatedAt).toEqual([]);
  });

  it("keeps the cloud's createdAt on an update and reports it (D-134)", async () => {
    const cloudTime = '2026-11-01T08:00:00.000Z';
    const phoneTime = '2026-11-29T18:00:00.000Z';
    mockState.existing.set('users/uid-1/budgets/overall_2026-11', {
      version: 2,
      createdAt: cloudTime,
    });
    mockState.existing.set('users/uid-1/budgets/x_2026-11', { version: 1, createdAt: phoneTime });

    const result = await store().commit('budgets', [
      { id: 'overall_2026-11', baseVersion: 2, data: { createdAt: phoneTime, version: 3 } },
      { id: 'x_2026-11', baseVersion: 1, data: { createdAt: phoneTime, version: 2 } },
      { id: 'new_2026-11', baseVersion: 0, data: { createdAt: phoneTime, version: 1 } },
    ]);

    expect(result.written).toEqual(['overall_2026-11', 'x_2026-11', 'new_2026-11']);
    expect(result.keptCreatedAt).toEqual([{ id: 'overall_2026-11', createdAt: cloudTime }]);
    expect(mockState.sets.map((set) => set.data.createdAt)).toEqual([
      cloudTime,
      phoneTime,
      phoneTime,
    ]);
  });
});

describe('deleteAll', () => {
  it("deletes every document of the user's three collections, in batches", async () => {
    mockState.pages = [
      [{ id: 't1', data: {} }],
      [],
      [
        { id: 'b1', data: {} },
        { id: 'b2', data: {} },
      ],
      [],
      [{ id: 'c1', data: {} }],
      [],
    ];

    await expect(store().deleteAll()).resolves.toBe(4);
    // Transactions and budgets before the categories they refer to (D-123).
    expect(mockState.deleted).toEqual([
      'users/uid-1/transactions/t1',
      'users/uid-1/budgets/b1',
      'users/uid-1/budgets/b2',
      'users/uid-1/categories/c1',
    ]);
  });

  it('an empty cloud: one read per collection, nothing deleted, 0', async () => {
    await expect(store().deleteAll()).resolves.toBe(0);
    expect(mockState.queries).toHaveLength(3);
    expect(mockState.deleted).toEqual([]);
  });
});

describe('failures', () => {
  it('a call that does not answer in time is "offline"', async () => {
    mockState.hang = true;
    await expect(store().pull('budgets', 0)).rejects.toEqual(new SyncError('offline'));
  });

  it.each([
    ['unavailable', 'offline'],
    ['deadline-exceeded', 'offline'],
    ['permission-denied', 'denied'],
    ['unauthenticated', 'denied'],
    ['internal', 'unknown'],
  ] as const)('Firestore %s becomes %s, without its message', async (code, failure) => {
    mockState.fail = new FirebaseError(code, 'Firestore said something secret');

    const error = await store()
      .commit('budgets', [])
      .catch((caught: unknown) => caught);

    expect(error).toEqual(new SyncError(failure));
    expect(String(error)).not.toContain('secret');
  });
});

describe('syncFailureOf', () => {
  it('a network TypeError is offline; anything else unknown', () => {
    expect(syncFailureOf(new TypeError('Network request failed'))).toBe('offline');
    expect(syncFailureOf(new Error('x'))).toBe('unknown');
    expect(syncFailureOf(new SyncError('denied'))).toBe('denied');
  });
});
