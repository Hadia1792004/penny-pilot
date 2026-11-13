import { renderRouter } from 'expo-router/testing-library';
import * as SQLite from 'expo-sqlite';

import { openExpoDb } from '@/db/expoClient';
import { runMigrations } from '@/db/migrate';
import { MIGRATIONS } from '@/db/migrations';
import type { DbClient } from '@/db/client';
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
  /** Writes test data (e.g. transactions) to the migrated database before the app starts. */
  setup?: (db: DbClient) => Promise<void>;
};

/**
 * Renders the whole app (`app/`) on a real migrated test database (`expo-sqlite` is the Jest
 * stand-in). A fresh database has `onboarding_complete = 0`, so tests of screens behind Welcome
 * use the default `onboarded: true`.
 */
export async function renderApp({
  initialUrl = '/',
  onboarded = true,
  setup,
}: RenderAppOptions = {}) {
  if (onboarded || setup) {
    const db = await openTestDatabase('hisaab.db');
    const client = await openExpoDb(db);
    await runMigrations(client, MIGRATIONS);
    if (onboarded) await completeOnboarding(client);
    await setup?.(client);
    jest.spyOn(SQLite, 'openDatabaseAsync').mockResolvedValueOnce(db);
  }
  return renderRouter('./app', { initialUrl });
}
