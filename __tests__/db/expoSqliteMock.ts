import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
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
 * `hisaab.db` is a fresh in-memory database on every open. Any other name (a profile's database,
 * D-122, or the Diagnostics self-test file) is a real temporary file, so it survives close and
 * reopen until `deleteDatabaseAsync` removes it — like on the phone. `resetDatabaseFiles` removes
 * them all, so one test's profile files never reach the next.
 *
 * The files live in one temporary folder per test file. It is created again if it has gone
 * (something outside Jest once removed it mid-run, and every later test failed with ENOENT), and
 * removed after the test file: Jest's sandboxed `process` never emits `exit`, so an exit handler
 * left one folder per test file behind.
 */

const APP_DATABASE = 'hisaab.db';
const directory = mkdtempSync(join(tmpdir(), 'hisaab-expo-sqlite-'));

/** The temporary folder, created again if it no longer exists. */
function ensureDirectory(): string {
  if (!existsSync(directory)) mkdirSync(directory, { recursive: true });
  return directory;
}

const pathFor = (name: string) => (name === APP_DATABASE ? ':memory:' : join(directory, name));

type Params = (string | number | null)[];

/** Open file connections, so `resetDatabaseFiles` can close them first (Windows locks open files). */
const openConnections = new Set<DatabaseSync>();

function closeAllConnections() {
  for (const db of openConnections) if (db.isOpen) db.close();
  openConnections.clear();
}

// Loaded while the test file is collected, so the hook belongs to the file. If a test loads this
// module first, Jest refuses the hook and the folder is left for the system to clear.
try {
  afterAll(() => {
    closeAllConnections();
    rmSync(directory, { recursive: true, force: true });
  });
} catch {
  // Not collecting: no clean-up hook.
}

export async function openDatabaseAsync(databaseName: string) {
  if (pathFor(databaseName) !== ':memory:') ensureDirectory();
  const db = new DatabaseSync(pathFor(databaseName), { enableForeignKeyConstraints: false });
  if (pathFor(databaseName) !== ':memory:') openConnections.add(db);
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
      openConnections.delete(db);
      if (db.isOpen) db.close();
    },
  };
}

/** Test helper (not in expo-sqlite): deletes every database file. */
export function resetDatabaseFiles() {
  closeAllConnections();
  for (const name of readdirSync(ensureDirectory())) {
    rmSync(join(directory, name), { force: true });
  }
}

/** Deletes a database file; rejects if there is none, like expo-sqlite. */
export async function deleteDatabaseAsync(databaseName: string) {
  const path = pathFor(databaseName);
  if (path === ':memory:' || !existsSync(path)) {
    throw new Error(`Database ${databaseName} does not exist.`);
  }
  for (const suffix of ['', '-wal', '-shm']) rmSync(`${path}${suffix}`, { force: true });
}
