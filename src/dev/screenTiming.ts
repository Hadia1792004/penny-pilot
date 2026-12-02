import type { DbClient } from '@/db/client';
import { listCategoriesForPicker } from '@/db/repositories/categoryRepository';
import { loadBudgetMonth } from '@/features/budgets/services/budgetService';
import { listCategories } from '@/features/categories/services/categoryService';
import { currentPeriod, loadReport } from '@/features/reports/services/reportService';
import { DEFAULT_HISTORY_FILTERS } from '@/features/transactions/services/query';
import {
  createTransaction,
  deleteTransaction,
  loadDashboard,
  loadHistory,
} from '@/features/transactions/services/transactionService';
import { addMonths, monthKey, toDateKey } from '@/lib/dates';

import { assertDevelopment, SeedError } from './historySeed';

/**
 * Screen-load timing (Phase 8 task 3, NFR-17, D-102, D-103) — development only, reached from
 * Diagnostics. Times the database part of each data screen's loader (PERF-1) and of saving a
 * transaction (PERF-5) on the user's real data; drawing the screen is checked by eye (PERF-2).
 */

/** PERF-1 and PERF-5: the slowest run of each item must not exceed this (D-102). */
export const LOAD_TARGET_MS = 300;

/** Each item runs this many times; the slowest run counts (D-102). */
export const TIMING_ROUNDS = 3;

/** Note of the transaction saved and deleted again to time a save. */
export const TIMING_NOTE = '[dev-timing]';

export type TimedItem = { label: string; slowestMs: number; withinTarget: boolean };

export type ScreenTimings = { items: TimedItem[]; rounds: number };

/**
 * Times each screen's loader, called as its hook calls it, and saving a Rs 1 expense that is
 * deleted again at once — never synced, so it is removed for good (D-101). The deletion runs even
 * when timing fails, so the user's data is left as it was.
 */
export async function timeScreenLoads(
  db: DbClient,
  now: Date = new Date(),
  clock: () => number = () => Date.now(),
): Promise<ScreenTimings> {
  assertDevelopment();
  const thisMonth = monthKey(now);
  const expense = await listCategoriesForPicker(db, 'expense');
  const income = await listCategoriesForPicker(db, 'income');
  const category = expense[0] ?? income[0];
  if (!category) throw new SeedError('NO_ACTIVE_CATEGORIES', 'Every category is archived.');
  const nowIso = now.toISOString();
  const saveInput = {
    type: category.type,
    amountMinor: 100,
    categoryId: category.id,
    date: toDateKey(now),
    note: TIMING_NOTE,
  };

  const loads: { label: string; run: () => Promise<unknown> }[] = [
    { label: 'Home (this month)', run: () => loadDashboard(db, now, thisMonth) },
    { label: 'Home (last month)', run: () => loadDashboard(db, now, addMonths(thisMonth, -1)) },
    { label: 'Transactions', run: () => loadHistory(db, DEFAULT_HISTORY_FILTERS, now) },
    { label: 'Budgets (this month)', run: () => loadBudgetMonth(db, thisMonth, now) },
    { label: 'Reports (Month)', run: () => loadReport(db, currentPeriod('month', now), now) },
    { label: 'Reports (Week)', run: () => loadReport(db, currentPeriod('week', now), now) },
    {
      label: 'Manage Categories',
      run: async () => {
        await listCategories(db, 'expense', false);
        await listCategories(db, 'income', false);
      },
    },
  ];
  const saveLabel = 'Saving a transaction';
  const slowest = new Map<string, number>();
  const note = (label: string, ms: number) =>
    slowest.set(label, Math.max(slowest.get(label) ?? 0, ms));

  for (let round = 0; round < TIMING_ROUNDS; round += 1) {
    for (const load of loads) {
      const start = clock();
      await load.run();
      note(load.label, clock() - start);
    }
    let savedId: number | null = null;
    try {
      const start = clock();
      savedId = await createTransaction(db, saveInput, { now: nowIso, today: saveInput.date });
      note(saveLabel, clock() - start);
    } finally {
      if (savedId !== null) await deleteTransaction(db, savedId, nowIso);
    }
  }

  const items = [...loads.map((load) => load.label), saveLabel].map((label) => {
    const slowestMs = Math.round(slowest.get(label) ?? 0);
    return { label, slowestMs, withinTarget: slowestMs <= LOAD_TARGET_MS };
  });
  return { items, rounds: TIMING_ROUNDS };
}
