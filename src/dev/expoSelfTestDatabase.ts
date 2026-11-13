import { deleteDatabaseAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { openExpoDb } from '@/db/expoClient';

import type { SelfTestDatabase } from './selfTests';

/** The temporary self-test file — never the user's `hisaab.db` (TESTING_STRATEGY.md §4.4). */
export const SELF_TEST_DATABASE_NAME = 'hisaab_selftest.db';

async function deleteFile(): Promise<boolean> {
  try {
    await deleteDatabaseAsync(SELF_TEST_DATABASE_NAME);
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
      await deleteFile(); // a file left over from an interrupted run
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
      return deleteFile();
    },
  };
}
