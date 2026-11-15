import { useCallback } from 'react';

import { useAsyncData, type Loadable } from '@/features/transactions/hooks/useTransactionData';
import { useDataVersion } from '@/providers/DataVersionProvider';
import { useDb } from '@/providers/DatabaseProvider';

import {
  currentPeriod,
  loadReport,
  type Report,
  type ReportPeriod,
} from '../services/reportService';

/** A stable text form of a period, for keys and comparisons. */
function periodKey(period: ReportPeriod): string {
  return period.kind === 'week' ? `week:${period.monday}` : `month:${period.month}`;
}

/**
 * The report of `period` (FR-REP-01–07). Reloads when the period changes, after any committed
 * write and when the app returns to the foreground (the data version), and when the current week
 * or month changes; while reloading it keeps showing the previous figures (APP_ARCHITECTURE.md
 * §5.1).
 */
export function useReport(period: ReportPeriod): Loadable<Report> & { refresh: () => void } {
  const db = useDb();
  const { version, bump } = useDataVersion();
  const key = periodKey(period);
  const current = periodKey(currentPeriod(period.kind));
  // `period` should be state (a stable object), so the loader only changes with the period.
  const load = useCallback(() => loadReport(db, period, new Date()), [db, period]);
  const state = useAsyncData(`${version}:${key}:${current}`, load, 'Reports', {
    keepPrevious: true,
  });
  // Keep the previous figures only while the same period reloads, never under another period.
  if (state.status === 'ready' && periodKey(state.data.period) !== key) {
    return { status: 'loading', refresh: bump };
  }
  return { ...state, refresh: bump };
}
