import { useCallback } from 'react';

import { APP_VERSION } from '@/constants/app';
import { todayKey } from '@/lib/dates';
import { useDb } from '@/providers/DatabaseProvider';

import { buildDataExport, jsonExportFileName, toJsonText } from '../services/jsonExportService';
import { shareTextFile } from '../services/shareFile';

/**
 * Export JSON (FR-SET-05, D-116): builds the file from the database and opens the share sheet.
 * The default categories always exist, so there is always something to export. Errors (including
 * `ShareUnavailableError`) are thrown for the screen to show.
 */
export function useExportJson() {
  const db = useDb();
  return useCallback(async (): Promise<void> => {
    const json = toJsonText(await buildDataExport(db, APP_VERSION));
    await shareTextFile(jsonExportFileName(todayKey()), json, 'application/json', 'Export data');
  }, [db]);
}
