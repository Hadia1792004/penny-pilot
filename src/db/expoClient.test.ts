import { createExpoDbClient, openExpoDb, type ExpoDatabase } from './expoClient';

/**
 * The expo-sqlite native module does not exist in Jest, so this checks only how the driver calls
 * it. The full contract runs against the real expo-sqlite on the phone (Diagnostics, task 12).
 */
function fakeExpoDatabase() {
  const calls: { method: string; source: string; params?: unknown }[] = [];
  const db: ExpoDatabase = {
    runAsync: async (source, params) => {
      calls.push({ method: 'runAsync', source, params });
      return { changes: 1, lastInsertRowId: 7 };
    },
    getAllAsync: async <T>(source: string, params: unknown) => {
      calls.push({ method: 'getAllAsync', source, params });
      return [{ id: 7 }] as T[];
    },
    execAsync: async (source) => {
      calls.push({ method: 'execAsync', source });
    },
  };
  return { db, calls };
}

describe('ExpoDbClient driver', () => {
  it('passes positional parameters as a new array and maps the run result', async () => {
    const { db, calls } = fakeExpoDatabase();
    const params = ['Lunch', 125050] as const;

    const result = await createExpoDbClient(db).run('INSERT INTO t VALUES (?, ?)', params);

    expect(result).toEqual({ changes: 1, lastInsertRowId: 7 });
    expect(calls[0]).toEqual({
      method: 'runAsync',
      source: 'INSERT INTO t VALUES (?, ?)',
      params: ['Lunch', 125050],
    });
    expect(calls[0]?.params).not.toBe(params);
  });

  it('reads rows with getAllAsync and runs schema SQL with execAsync', async () => {
    const { db, calls } = fakeExpoDatabase();
    const client = createExpoDbClient(db);

    await expect(client.getFirst('SELECT id FROM t WHERE id = ?', [7])).resolves.toEqual({ id: 7 });
    await client.exec('CREATE TABLE t (id INTEGER) STRICT');

    expect(calls.map((call) => call.method)).toEqual(['getAllAsync', 'execAsync']);
  });

  it('uses BEGIN IMMEDIATE on the same connection, not withExclusiveTransactionAsync (D-55)', async () => {
    const { db, calls } = fakeExpoDatabase();

    await createExpoDbClient(db).withTransaction((tx) => tx.run('DELETE FROM t'));

    expect(calls.map((call) => call.source)).toEqual([
      'BEGIN IMMEDIATE',
      'DELETE FROM t',
      'COMMIT',
    ]);
  });

  it('openExpoDb runs the start-up PRAGMAs', async () => {
    const { db, calls } = fakeExpoDatabase();

    await openExpoDb(db);

    expect(calls[0]?.source).toContain('PRAGMA foreign_keys = ON');
  });
});
