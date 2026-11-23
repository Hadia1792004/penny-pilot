import { openDatabaseAsync } from 'expo-sqlite';

import type { DbClient } from '@/db/client';
import { openExpoDb } from '@/db/expoClient';
import { runMigrations } from '@/db/migrate';
import { MIGRATIONS } from '@/db/migrations';
import { getSetting, setSetting } from '@/db/repositories/settingsRepository';

import {
  completeOnboarding,
  getThemeSetting,
  isOnboardingComplete,
  isProfileNoticeShown,
  markProfileNoticeShown,
  restartOnboarding,
  saveThemeSetting,
} from './settingsService';

/** Onboarding flag (FR-ONB-02, D-58) and theme (FR-SET-01, D-91) on a real migrated test database. */

let db: DbClient;

beforeEach(async () => {
  db = await openExpoDb(await openDatabaseAsync('hisaab.db'));
  await runMigrations(db, MIGRATIONS);
});

describe('settingsService — onboarding', () => {
  it('is not complete on a fresh database', async () => {
    await expect(isOnboardingComplete(db)).resolves.toBe(false);
  });

  it('completeOnboarding stores "1" with the given time', async () => {
    await completeOnboarding(db, '2026-11-12T10:00:00.000Z');

    await expect(isOnboardingComplete(db)).resolves.toBe(true);
    await expect(
      db.getFirst("SELECT value, updated_at FROM settings WHERE key = 'onboarding_complete'"),
    ).resolves.toEqual({ value: '1', updated_at: '2026-11-12T10:00:00.000Z' });
  });

  it('defaults the time to now', async () => {
    const before = new Date().toISOString();
    await completeOnboarding(db);

    const row = await db.getFirst<{ updated_at: string }>(
      "SELECT updated_at FROM settings WHERE key = 'onboarding_complete'",
    );
    expect(row?.updated_at && row.updated_at >= before).toBe(true);
  });

  it.each(['2', 'yes', 'true', ' 1', ''])(
    'treats the invalid stored value %p as not complete',
    async (value) => {
      await setSetting(db, 'onboarding_complete', value, '2026-11-12T10:00:00.000Z');

      await expect(isOnboardingComplete(db)).resolves.toBe(false);
    },
  );

  it('treats a missing row as not complete', async () => {
    await db.run("DELETE FROM settings WHERE key = 'onboarding_complete'");

    await expect(isOnboardingComplete(db)).resolves.toBe(false);
    await completeOnboarding(db);
    await expect(getSetting(db, 'onboarding_complete')).resolves.toBe('1');
  });
});

describe('settingsService — theme', () => {
  it('is System on a fresh database (D-11)', async () => {
    await expect(getThemeSetting(db)).resolves.toBe('system');
  });

  it.each(['light', 'dark', 'system'] as const)('saves and reads back %s', async (theme) => {
    await saveThemeSetting(db, theme, '2026-11-16T10:00:00.000Z');

    await expect(getThemeSetting(db)).resolves.toBe(theme);
    await expect(
      db.getFirst("SELECT value, updated_at FROM settings WHERE key = 'theme'"),
    ).resolves.toEqual({ value: theme, updated_at: '2026-11-16T10:00:00.000Z' });
  });

  it.each(['Dark', 'auto', ' light', ''])(
    'treats the invalid stored value %p as System',
    async (value) => {
      await setSetting(db, 'theme', value, '2026-11-16T10:00:00.000Z');

      await expect(getThemeSetting(db)).resolves.toBe('system');
    },
  );

  it('treats a missing row as System and can save it again', async () => {
    await db.run("DELETE FROM settings WHERE key = 'theme'");

    await expect(getThemeSetting(db)).resolves.toBe('system');
    await saveThemeSetting(db, 'dark');
    await expect(getSetting(db, 'theme')).resolves.toBe('dark');
  });

  it('rejects a value that is not a theme and writes nothing', async () => {
    await expect(saveThemeSetting(db, 'sepia' as 'dark')).rejects.toThrow();

    await expect(getSetting(db, 'theme')).resolves.toBe('system');
  });
});

describe('settingsService — onboarding restart and the profile notice (D-121, D-122)', () => {
  it('restartOnboarding stores "0", so Welcome shows again', async () => {
    await completeOnboarding(db);
    await restartOnboarding(db, '2026-11-21T10:00:00.000Z');

    await expect(isOnboardingComplete(db)).resolves.toBe(false);
  });

  it('the profile notice is not shown yet on a fresh database, then is marked shown', async () => {
    await expect(isProfileNoticeShown(db)).resolves.toBe(false);

    await markProfileNoticeShown(db, '2026-11-21T10:00:00.000Z');

    await expect(isProfileNoticeShown(db)).resolves.toBe(true);
    await expect(getSetting(db, 'profile_notice_shown')).resolves.toBe('1');
  });

  it('treats an invalid stored value as not shown', async () => {
    await setSetting(db, 'profile_notice_shown', 'maybe', '2026-11-21T10:00:00.000Z');
    await expect(isProfileNoticeShown(db)).resolves.toBe(false);
  });
});
