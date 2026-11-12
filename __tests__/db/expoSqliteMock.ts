import { DatabaseSync } from 'node:sqlite';

/**
 * Jest stand-in for expo-sqlite (the `app` project maps `expo-sqlite` here, D-57). The native
 * module does not exist in Jest, so `openDatabaseAsync` opens a fresh in-memory `node:sqlite`
 * database with the behaviour the app relies on: positional parameters, plain-object rows, and
 * foreign keys off until the app's start-up PRAGMA turns them on. Route tests therefore run the
 * real migrations and SQL.
 */

type Params = (string | number | null)[];

export async function openDatabaseAsync(_databaseName: string) {
  const db = new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });
  return {
    runAsync: async (source: string, params: Params) => {
      const { changes, lastInsertRowid } = db.prepare(source).run(...params);
      return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) };
    },
    getAllAsync: async <T>(source: string, params: Params) =>
      db
        .prepare(source)
        .all(...params)
        .map((row) => ({ ...row }) as T),
    execAsync: async (source: string) => {
      db.exec(source);
    },
    closeAsync: async () => {
      if (db.isOpen) db.close();
    },
  };
}
