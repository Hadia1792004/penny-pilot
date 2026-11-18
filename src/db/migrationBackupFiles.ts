import { deleteDatabaseAsync } from 'expo-sqlite';

import { migrationBackupName } from './migrationBackup';
import { MIGRATIONS } from './migrations';

/**
 * Deletes every pre-migration copy (`hisaab-backup-v1.db` …) on the phone, so data removed by
 * Reset all data does not survive in a copy (D-101). expo-sqlite rejects when a file does not
 * exist, which is the normal case; any other failure is logged in development only.
 */
export async function deleteMigrationBackups(): Promise<void> {
  for (let version = 1; version < MIGRATIONS.length; version += 1) {
    try {
      await deleteDatabaseAsync(migrationBackupName(version));
    } catch (error) {
      if (__DEV__ && !/not exist/i.test(String(error))) {
        console.error('A pre-migration backup could not be deleted.', error);
      }
    }
  }
}
