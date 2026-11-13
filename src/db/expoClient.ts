import type { SQLiteBindParams, SQLiteRunResult } from 'expo-sqlite';

import { createDbClient, openDb, type DbClient, type DbDriver } from './client';

/**
 * The parts of expo-sqlite's `SQLiteDatabase` the driver uses. `withExclusiveTransactionAsync` is
 * deliberately not used: it opens a second connection where `foreign_keys` is off (D-55).
 */
export type ExpoDatabase = {
  runAsync(source: string, params: SQLiteBindParams): Promise<SQLiteRunResult>;
  getAllAsync<T>(source: string, params: SQLiteBindParams): Promise<T[]>;
  execAsync(source: string): Promise<void>;
};

/** Wraps the app's single expo-sqlite connection (APP_ARCHITECTURE.md §4.2). */
export function createExpoDriver(db: ExpoDatabase): DbDriver {
  return {
    run: async (sql, params) => {
      const { changes, lastInsertRowId } = await db.runAsync(sql, [...params]);
      return { changes, lastInsertRowId };
    },
    getAll: (sql, params) => db.getAllAsync<Record<string, unknown>>(sql, [...params]),
    exec: (sql) => db.execAsync(sql),
  };
}

export function createExpoDbClient(db: ExpoDatabase): DbClient {
  return createDbClient(createExpoDriver(db));
}

/** Creates the client and runs the start-up PRAGMAs. */
export function openExpoDb(db: ExpoDatabase): Promise<DbClient> {
  return openDb(createExpoDriver(db));
}
