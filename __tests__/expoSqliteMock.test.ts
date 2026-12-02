import { openDatabaseAsync } from 'expo-sqlite';

import { openExpoDb } from '@/db/expoClient';
import { runMigrations } from '@/db/migrate';
import { MIGRATIONS } from '@/db/migrations';

/** The Jest stand-in for expo-sqlite (`__tests__/db/expoSqliteMock.ts`, D-57) used by route tests. */
describe('expo-sqlite in Jest', () => {
  it('opens a real SQLite database that runs the app migrations', async () => {
    const db = await openDatabaseAsync('hisaab.db');
    const client = await openExpoDb(db);

    await expect(runMigrations(client, MIGRATIONS)).resolves.toBe(MIGRATIONS.length);
    await expect(client.getFirst('SELECT COUNT(*) AS n FROM categories')).resolves.toEqual({
      n: 13,
    });
    await expect(client.getFirst('PRAGMA foreign_keys')).resolves.toEqual({ foreign_keys: 1 });
    await db.closeAsync();
  });

  it('gives every open a fresh database', async () => {
    const first = await openExpoDb(await openDatabaseAsync('hisaab.db'));
    await first.exec('CREATE TABLE marker (id INTEGER) STRICT');
    const second = await openExpoDb(await openDatabaseAsync('hisaab.db'));

    await expect(
      second.getAll("SELECT name FROM sqlite_schema WHERE name = 'marker'"),
    ).resolves.toEqual([]);
  });
});
