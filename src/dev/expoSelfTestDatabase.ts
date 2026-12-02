import { deleteDatabaseAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { openExpoDb } from '@/db/expoClient';
import { siblingPath } from '@/db/migrationBackup';

import type { SelfTestDatabase } from './selfTests';

/** The temporary self-test file — never the user's `hisaab.db` (TESTING_STRATEGY.md §4.4). */
export const SELF_TEST_DATABASE_NAME = 'hisaab_selftest.db';

/** DEV-17's copy of the self-test file (the pre-migration backup step, D-101). */
export const SELF_TEST_COPY_NAME = 'hisaab_selftest_copy.db';

async function deleteFile(name: string): Promise<boolean> {
  try {
    await deleteDatabaseAsync(name);
    return true;
  } catch {
    // Nothing to delete (first run) also lands here.
    return false;
  }
}

/** The self-test database on the phone's real expo-sqlite (Diagnostics, Phase 3 task 12). */
export function expoSelfTestDatabase(): SelfTestDatabase {
  let connection: SQLiteDatabase | null = null;

  const close = async () => {
    const open = connection;
    connection = null;
    await open?.closeAsync();
  };
  const openFile = async () => {
    connection = await openDatabaseAsync(SELF_TEST_DATABASE_NAME);
    return openExpoDb(connection);
  };

  return {
    open: async () => {
      // Files left over from an interrupted run.
      await deleteFile(SELF_TEST_COPY_NAME);
      await deleteFile(SELF_TEST_DATABASE_NAME);
      return openFile();
    },
    reopen: async () => {
      await close();
      return openFile();
    },
    dispose: async () => {
      try {
        await close();
      } catch {
        // Already closed or broken; the delete below still runs.
      }
      await deleteFile(SELF_TEST_COPY_NAME); // absent when DEV-17 did not get that far
      return deleteFile(SELF_TEST_DATABASE_NAME);
    },
    copyPath: () => (connection ? siblingPath(connection.databasePath, SELF_TEST_COPY_NAME) : null),
  };
}
