import { getSetting, setSetting } from '@/db/repositories/settingsRepository';

import { FIXED_NOW, openMigratedDb } from './fixtures';
import type { NodeDb } from './nodeClient';

/** Settings repository against real SQLite (DATABASE_DESIGN.md §4.4). */
describe('settingsRepository', () => {
  let db: NodeDb;

  beforeEach(async () => {
    db = await openMigratedDb();
  });

  afterEach(() => {
    db.close();
  });

  it('reads the seeded settings', async () => {
    await expect(getSetting(db.client, 'onboarding_complete')).resolves.toBe('0');
    await expect(getSetting(db.client, 'theme')).resolves.toBe('system');
  });

  it('returns null for a key that has no row', async () => {
    await expect(getSetting(db.client, 'missing')).resolves.toBeNull();
  });

  it('updates an existing setting and its updated_at', async () => {
    await setSetting(db.client, 'onboarding_complete', '1', '2026-11-13T08:00:00.000Z');

    await expect(
      db.client.getAll("SELECT value, updated_at FROM settings WHERE key = 'onboarding_complete'"),
    ).resolves.toEqual([{ value: '1', updated_at: '2026-11-13T08:00:00.000Z' }]);
    await expect(db.client.getFirst('SELECT COUNT(*) AS n FROM settings')).resolves.toEqual({
      n: 2,
    });
  });

  it('creates a setting that has no row yet', async () => {
    await db.client.run("DELETE FROM settings WHERE key = 'theme'");

    await setSetting(db.client, 'theme', 'dark', FIXED_NOW);

    await expect(getSetting(db.client, 'theme')).resolves.toBe('dark');
  });

  it('binds the value as a parameter, never as SQL', async () => {
    await setSetting(db.client, 'theme', "x'); DROP TABLE settings; --", FIXED_NOW);

    await expect(getSetting(db.client, 'theme')).resolves.toBe("x'); DROP TABLE settings; --");
  });
});
