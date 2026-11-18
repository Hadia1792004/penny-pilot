import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Jest stand-in for expo-sqlite (the `app` project maps `expo-sqlite` here, D-57). The native
 * module does not exist in Jest, so `openDatabaseAsync` opens a `node:sqlite` database with the
 * behaviour the app relies on: positional parameters, plain-object rows, and foreign keys off
 * until the app's start-up PRAGMA turns them on. Route tests therefore run the real migrations
 * and SQL.
 *
 * `hisaab.db` is a fresh in-memory database on every open. Any other name (the Diagnostics
 * self-test file) is a real temporary file, so it survives close and reopen until
 * `deleteDatabaseAsync` removes it — like on the phone.
 */

const APP_DATABASE = 'hisaab.db';
const directory = mkdtempSync(join(tmpdir(), 'hisaab-expo-sqlite-'));
process.on('exit', () => rmSync(directory, { recursive: true, force: true }));

const pathFor = (name: string) => (name === APP_DATABASE ? ':memory:' : join(directory, name));

type Params = (string | number | null)[];

export async function openDatabaseAsync(databaseName: string) {
  const db = new DatabaseSync(pathFor(databaseName), { enableForeignKeyConstraints: false });
  return {
    /** Like expo-sqlite's absolute file path; `:memory:` for the in-memory app database. */
    databasePath: pathFor(databaseName),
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

/** Deletes a database file; rejects if there is none, like expo-sqlite. */
export async function deleteDatabaseAsync(databaseName: string) {
  const path = pathFor(databaseName);
  if (path === ':memory:' || !existsSync(path)) {
    throw new Error(`Database ${databaseName} does not exist.`);
  }
  for (const suffix of ['', '-wal', '-shm']) rmSync(`${path}${suffix}`, { force: true });
}
