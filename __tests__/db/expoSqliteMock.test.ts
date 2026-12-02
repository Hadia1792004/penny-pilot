import { existsSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';

import { openDatabaseAsync, resetDatabaseFiles } from './expoSqliteMock';

/**
 * The Jest stand-in for expo-sqlite (D-57, `expoSqliteMock.ts`): profile files are real files in
 * a temporary folder, removed by `resetDatabaseFiles`, and the folder is created again if it has
 * gone. The route tests' use of it is covered by `__tests__/expoSqliteMock.test.ts`.
 */

const MARKER = "SELECT name FROM sqlite_schema WHERE name = 'marker'";

describe('expo-sqlite stand-in: profile files', () => {
  it('keeps a profile file until resetDatabaseFiles removes it', async () => {
    const file = await openDatabaseAsync('hisaab-account-uidA.db');
    await file.execAsync('CREATE TABLE marker (id INTEGER) STRICT');
    await file.closeAsync();
    const reopened = await openDatabaseAsync('hisaab-account-uidA.db');
    await expect(reopened.getAllAsync(MARKER, [])).resolves.toEqual([{ name: 'marker' }]);

    resetDatabaseFiles();

    const fresh = await openDatabaseAsync('hisaab-account-uidA.db');
    await expect(fresh.getAllAsync(MARKER, [])).resolves.toEqual([]);
    await fresh.closeAsync();
  });

  // Regression (24 Nov 2026): the temporary folder disappeared during a full run, and every later
  // route test failed in resetDatabaseFiles with ENOENT.
  it('recovers when its temporary folder has been removed', async () => {
    const file = await openDatabaseAsync('hisaab-guest.db');
    const folder = dirname(file.databasePath);
    await file.closeAsync();
    rmSync(folder, { recursive: true, force: true });
    expect(existsSync(folder)).toBe(false);

    expect(() => resetDatabaseFiles()).not.toThrow();
    const reopened = await openDatabaseAsync('hisaab-guest.db');
    await reopened.execAsync('CREATE TABLE marker (id INTEGER) STRICT');
    await expect(reopened.getAllAsync(MARKER, [])).resolves.toEqual([{ name: 'marker' }]);
    expect(existsSync(folder)).toBe(true);
    await reopened.closeAsync();
  });
});
