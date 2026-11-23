import { DbError, type DbClient } from './client';
import { databaseBaseName, DEVICE_DATABASE_NAME } from './profileDatabase';

/**
 * Copy of the database made before migrating an existing database (DATABASE_DESIGN.md §9, D-101).
 * `VACUUM INTO` writes a consistent copy from the open connection; it cannot run inside a
 * transaction, so the runner calls it before the first pending migration. The copy is not
 * encrypted, like the database itself, and Reset all data deletes it.
 */

/**
 * `hisaab-backup-v1.db` for the copy of `hisaab.db` made before migrating away from version 1;
 * another profile's file gets its own names, e.g. `hisaab-guest-backup-v4.db` (D-122).
 */
export function migrationBackupName(
  fromVersion: number,
  databaseName: string = DEVICE_DATABASE_NAME,
): string {
  return `${databaseBaseName(databaseName)}-backup-v${fromVersion}.db`;
}

/** The file name at the end of a path. */
function fileNameOf(path: string): string {
  return path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1);
}

/** `databasePath` with its file name replaced, or `null` for a path without a folder (in memory). */
export function siblingPath(databasePath: string, fileName: string): string | null {
  const slash = Math.max(databasePath.lastIndexOf('/'), databasePath.lastIndexOf('\\'));
  return slash < 0 ? null : `${databasePath.slice(0, slash + 1)}${fileName}`;
}

/** The copy could not be made, so the migration must not run. */
export class MigrationBackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MigrationBackupError';
  }
}

/**
 * Writes a copy of the open database to `path`. An existing file is kept, not overwritten: it is
 * the copy of an earlier attempt, made from the same version (`'kept'`).
 */
export async function writeDatabaseCopy(
  client: DbClient,
  path: string,
): Promise<'created' | 'kept'> {
  try {
    await client.run('VACUUM INTO ?', [path]);
    return 'created';
  } catch (error) {
    if (error instanceof DbError && /output file already exists/i.test(error.detail)) {
      return 'kept';
    }
    throw error;
  }
}

/** The runner's `beforeMigrating` step: copies the database next to itself before migrating. */
export async function backupBeforeMigration(
  client: DbClient,
  databasePath: string,
  fromVersion: number,
): Promise<'created' | 'kept'> {
  const path = siblingPath(
    databasePath,
    migrationBackupName(fromVersion, fileNameOf(databasePath)),
  );
  if (path === null) {
    throw new MigrationBackupError('The database has no file to copy before migrating.');
  }
  return writeDatabaseCopy(client, path);
}
