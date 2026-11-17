import { useCallback } from 'react';

import { todayKey } from '@/lib/dates';
import { useDb } from '@/providers/DatabaseProvider';

import { buildTransactionsCsv, exportFileName } from '../services/exportService';
import { shareTextFile } from '../services/shareFile';

/** `empty`: there were no transactions, so nothing was written or shared (D-94). */
export type ExportResult = 'shared' | 'empty';

/**
 * Export CSV (FR-SET-05): builds the file from the database and opens the share sheet. Errors
 * (including `ShareUnavailableError`) are thrown for the screen to show.
 */
export function useExportCsv() {
  const db = useDb();
  return useCallback(async (): Promise<ExportResult> => {
    const csv = await buildTransactionsCsv(db);
    if (csv === null) return 'empty';
    await shareTextFile(exportFileName(todayKey()), csv, 'text/csv', 'Export transactions');
    return 'shared';
  }, [db]);
}
