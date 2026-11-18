import type { DbClient } from './client';

/**
 * Migration runner (DATABASE_DESIGN.md §9). `PRAGMA user_version` holds the schema version; each
 * pending migration runs in its own transaction together with the version update, so a failure
 * leaves both the schema and the version unchanged.
 */

export type Migration = {
  version: number;
  /** Changes the schema with `tx.exec` and writes data with `tx.run`; `now` is an ISO UTC time. */
  up: (tx: DbClient, now: string) => Promise<void>;
};

/** The database was written by a newer app version; opening it could damage the data. */
export class SchemaVersionError extends Error {
  readonly found: number;
  readonly supported: number;

  constructor(found: number, supported: number) {
    super(`Database schema version ${found} is newer than this app supports (${supported}).`);
    this.name = 'SchemaVersionError';
    this.found = found;
    this.supported = supported;
  }
}

export async function getSchemaVersion(client: DbClient): Promise<number> {
  const row = await client.getFirst<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/** Migration versions must be 1, 2, 3 … in order — the list is code, never user input. */
function checkMigrationList(migrations: readonly Migration[]): void {
  migrations.forEach((migration, index) => {
    if (migration.version !== index + 1) {
      throw new Error(`Migration at position ${index + 1} has version ${migration.version}.`);
    }
  });
}

/**
 * Runs every pending migration and returns the schema version reached. `beforeMigrating` runs
 * once, before the first pending migration of an existing database (version ≥ 1) — the app makes
 * its backup copy there (D-101). If it fails, no migration runs and the version is unchanged.
 */
export async function runMigrations(
  client: DbClient,
  migrations: readonly Migration[],
  now: () => string = () => new Date().toISOString(),
  beforeMigrating?: (fromVersion: number) => Promise<unknown>,
): Promise<number> {
  checkMigrationList(migrations);
  const latest = migrations.length;
  const current = await getSchemaVersion(client);
  if (current > latest) throw new SchemaVersionError(current, latest);
  if (current >= 1 && current < latest) await beforeMigrating?.(current);

  for (const migration of migrations.slice(current)) {
    await client.withTransaction(async (tx) => {
      await migration.up(tx, now());
      // PRAGMA cannot take a bound parameter; the version is a checked integer from the list.
      await tx.exec(`PRAGMA user_version = ${migration.version}`);
    });
  }
  return Math.max(current, latest);
}
