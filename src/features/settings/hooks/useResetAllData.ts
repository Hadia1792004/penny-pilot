import { useCallback } from 'react';

import { deleteMigrationBackups } from '@/db/migrationBackupFiles';
import { useDataVersion } from '@/providers/DataVersionProvider';
import { useDb } from '@/providers/DatabaseProvider';

import { resetAllData } from '../services/resetService';

/**
 * Runs Reset all data (FR-SET-03). Errors are thrown for the screen to show; after a committed
 * reset the pre-migration copies are deleted too (D-101), and the data version increases once, so
 * every data screen reloads (APP_ARCHITECTURE.md §5.1).
 */
export function useResetAllData() {
  const db = useDb();
  const { bump } = useDataVersion();
  return useCallback(async () => {
    await resetAllData(db);
    await deleteMigrationBackups();
    bump();
  }, [db, bump]);
}
