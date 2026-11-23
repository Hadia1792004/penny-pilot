import { renderRouter } from 'expo-router/testing-library';
import * as SQLite from 'expo-sqlite';

import { openExpoDb } from '@/db/expoClient';
import { runMigrations } from '@/db/migrate';
import { MIGRATIONS } from '@/db/migrations';
import type { DbClient } from '@/db/client';
import { setSyncState } from '@/db/repositories/syncRepository';
import { completeOnboarding } from '@/features/settings/services/settingsService';

// Captured when this file loads, before any test spies on it: the helper's own database must
// not consume a test's mocked open result.
const openTestDatabase = SQLite.openDatabaseAsync;

type RenderAppOptions = {
  initialUrl?: string;
  /**
   * `true` (default): Get Started was already tapped, so the app opens on `initialUrl`.
   * `false`: a fresh install, which shows Welcome first (D-58).
   */
  onboarded?: boolean;
  /**
   * The account `hisaab.db` belongs to (D-122): that account, signed in, sees its data; signed out,
   * the app opens `hisaab-guest.db`. Default: none, so `hisaab.db` is the guest's.
   */
  owner?: string;
  /** Writes test data (e.g. transactions) to `hisaab.db` before the app starts. */
  setup?: (db: DbClient) => Promise<void>;
  /**
   * Profile files that already exist on the phone (D-122), e.g. `hisaab-account-uidA.db`: each is
   * migrated to `version` (default: the latest), then given its test data.
   */
  profiles?: Record<string, { version?: number; setup?: (db: DbClient) => Promise<void> }>;
  /** Replaces the opened `hisaab.db` connection, e.g. to record its statements. */
  wrapDevice?: (db: DeviceConnection) => DeviceConnection;
};

type DeviceConnection = Awaited<ReturnType<typeof SQLite.openDatabaseAsync>>;

/** The stand-in's own helper, not part of expo-sqlite's types. */
const resetDatabaseFiles = (SQLite as unknown as { resetDatabaseFiles: () => void })
  .resetDatabaseFiles;

/**
 * Renders the whole app (`app/`) on a real migrated test database (`expo-sqlite` is the Jest
 * stand-in). A fresh database has `onboarding_complete = 0`, so tests of screens behind Welcome
 * use the default `onboarded: true`.
 */
export async function renderApp({
  initialUrl = '/',
  onboarded = true,
  owner,
  setup,
  profiles = {},
  wrapDevice,
}: RenderAppOptions = {}) {
  // A fresh phone: no profile database from an earlier test.
  resetDatabaseFiles();
  for (const [name, profile] of Object.entries(profiles)) {
    const file = await openTestDatabase(name);
    const client = await openExpoDb(file);
    await runMigrations(client, MIGRATIONS.slice(0, profile.version ?? MIGRATIONS.length));
    await profile.setup?.(client);
    await file.closeAsync();
  }
  if (onboarded || setup || owner || wrapDevice) {
    const db = await openTestDatabase('hisaab.db');
    const client = await openExpoDb(db);
    await runMigrations(client, MIGRATIONS);
    if (onboarded) await completeOnboarding(client);
    if (owner) await setSyncState(client, 'account_uid', owner);
    await setup?.(client);
    jest.spyOn(SQLite, 'openDatabaseAsync').mockResolvedValueOnce(wrapDevice ? wrapDevice(db) : db);
  }
  return renderRouter('./app', { initialUrl });
}
