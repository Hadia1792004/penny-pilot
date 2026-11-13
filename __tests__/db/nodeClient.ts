import { DatabaseSync } from 'node:sqlite';

import { openDb, type DbClient, type DbDriver } from '@/db/client';

/**
 * NodeDbClient — the test adapter (APP_ARCHITECTURE.md §4.2). The only file that uses
 * `node:sqlite` (TECH_STACK_AND_LIBRARIES.md §4.2, D-54).
 */

/** node:sqlite may return `bigint`; pass numbers through and leave the safety check to the core. */
function toNumber(value: number | bigint): number {
  return typeof value === 'bigint' ? Number(value) : value;
}

export function createNodeDriver(db: DatabaseSync): DbDriver {
  return {
    run: async (sql, params) => {
      const { changes, lastInsertRowid } = db.prepare(sql).run(...params);
      return { changes: toNumber(changes), lastInsertRowId: toNumber(lastInsertRowid) };
    },
    // node:sqlite rows have a null prototype; the contract (AC-03) requires plain objects.
    getAll: async (sql, params) =>
      db
        .prepare(sql)
        .all(...params)
        .map((row) => ({ ...row })),
    exec: async (sql) => {
      db.exec(sql);
    },
  };
}

export type NodeDb = { client: DbClient; close: () => void };

/** Opens a database (in memory by default) with the start-up PRAGMAs, like the app does. */
/**
 * node:sqlite turns foreign keys on by default; standard SQLite (and expo-sqlite on the phone)
 * starts with them off. Opening like the phone means the app's own start-up PRAGMA is what turns
 * them on, so a missing PRAGMA fails the tests (AC-12, AC-13).
 */
export function openRawNodeDatabase(path = ':memory:'): DatabaseSync {
  return new DatabaseSync(path, { enableForeignKeyConstraints: false });
}

export async function openNodeDb(path = ':memory:'): Promise<NodeDb> {
  const db = openRawNodeDatabase(path);
  const client = await openDb(createNodeDriver(db));
  // Safe to call twice: a test may close early (e.g. to reopen a file) and again in afterEach.
  return {
    client,
    close: () => {
      if (db.isOpen) db.close();
    },
  };
}
