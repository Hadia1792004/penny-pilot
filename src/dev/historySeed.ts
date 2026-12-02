import { EARLIEST_TRANSACTION_DATE } from '@/constants/limits';
import type { DbClient } from '@/db/client';
import { listCategoriesForPicker } from '@/db/repositories/categoryRepository';
import { escapeLike, insertTransaction } from '@/db/repositories/transactionRepository';
import {
  DEFAULT_HISTORY_FILTERS,
  type HistoryFilters,
} from '@/features/transactions/services/query';
import { loadHistory } from '@/features/transactions/services/transactionService';
import { addDays, toDateKey } from '@/lib/dates';

/**
 * 1,000-transaction performance data (Phase 4 task 6, TC-HIS-12, NFR-03, D-62, D-67) —
 * development only, reached from Diagnostics. The rows go into the user's real database so the
 * real Transactions screen can be timed. Every seeded row carries two markers, and removal
 * deletes a row only when it has both, so the user's own transactions are never removed.
 */

export const SEED_COUNT = 1000;

/** Marker 1: every seeded note starts with this. */
export const SEED_NOTE_PREFIX = '[dev-seed] ';

/** Marker 2: a fixed creation time; the app always stores the real moment of saving. */
export const SEED_CREATED_AT = '2000-01-01T00:00:00.000Z';

/** Seeded rows are spread over this many days up to today. */
const SEED_DAYS = 365;

/** Fixed starting number of the generator, so every run produces the same data. */
const SEED_NUMBER = 20261113;

const NOTES = [
  'Lunch',
  'Uber ride',
  'Groceries',
  'Mobile load',
  'Tea and snacks',
  'Petrol',
  'Books',
  'Electricity bill',
  'Pharmacy',
  'Dinner out',
  'Bus fare',
  'Gift',
] as const;

export type SeedErrorCode = 'NOT_DEVELOPMENT' | 'ALREADY_SEEDED' | 'NO_ACTIVE_CATEGORIES';

export class SeedError extends Error {
  readonly code: SeedErrorCode;

  constructor(code: SeedErrorCode, detail: string) {
    super(`${code}: ${detail}`);
    this.name = 'SeedError';
    this.code = code;
  }
}

/** Second guard besides the hidden route: these tools never run in a release build. */
export function assertDevelopment(): void {
  if (!__DEV__) throw new SeedError('NOT_DEVELOPMENT', 'Performance data is development only.');
}

/**
 * Both markers, on live rows only (D-101); `[` is not special in LIKE, `%`, `_` and `\` are
 * escaped.
 */
const MARKED = "deleted_at IS NULL AND created_at = ? AND note LIKE ? ESCAPE '\\'";
const MARKED_PARAMS = [SEED_CREATED_AT, `${escapeLike(SEED_NOTE_PREFIX)}%`];

/**
 * Deterministic pseudo-random numbers in [0, 1) (mulberry32). Only for test data: the same
 * starting number always gives the same sequence.
 */
function generator(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number of rupees in [min, max], as paisa. */
function rupees(random: () => number, min: number, max: number): number {
  return (min + Math.floor(random() * (max - min + 1))) * 100;
}

/** How many marked test transactions exist. */
export async function countTestTransactions(db: DbClient): Promise<number> {
  const row = await db.getFirst<{ n: number }>(
    `SELECT COUNT(*) AS n FROM transactions WHERE ${MARKED}`,
    MARKED_PARAMS,
  );
  return row?.n ?? 0;
}

/**
 * Adds 1,000 marked transactions over the last 12 months (about 85 % expenses), using the active
 * categories of each type. All or nothing, in one database transaction. Refuses when test
 * transactions already exist, so there are never 2,000.
 */
export async function seedTestTransactions(db: DbClient, now: Date = new Date()): Promise<number> {
  assertDevelopment();
  return db.withTransaction(async (tx) => {
    if ((await countTestTransactions(tx)) > 0) {
      throw new SeedError('ALREADY_SEEDED', 'Test transactions already exist.');
    }
    const expense = await listCategoriesForPicker(tx, 'expense');
    const income = await listCategoriesForPicker(tx, 'income');
    if (expense.length === 0 && income.length === 0) {
      throw new SeedError('NO_ACTIVE_CATEGORIES', 'Every category is archived.');
    }
    const random = generator(SEED_NUMBER);
    const today = toDateKey(now);
    for (let index = 0; index < SEED_COUNT; index += 1) {
      const wantsIncome = random() < 0.15;
      const isIncome = income.length > 0 && (wantsIncome || expense.length === 0);
      const pool = isIncome ? income : expense;
      const category = pool[index % pool.length];
      if (!category) continue; // unreachable: `pool` is never empty here
      const date = addDays(today, -Math.floor((index * SEED_DAYS) / SEED_COUNT));
      await insertTransaction(
        tx,
        {
          type: isIncome ? 'income' : 'expense',
          amountMinor: isIncome ? rupees(random, 5000, 100000) : rupees(random, 50, 20000),
          categoryId: category.id,
          date: date < EARLIEST_TRANSACTION_DATE ? EARLIEST_TRANSACTION_DATE : date,
          note: `${SEED_NOTE_PREFIX}${NOTES[Math.floor(random() * NOTES.length)] ?? 'Test'}`,
        },
        SEED_CREATED_AT,
      );
    }
    return SEED_COUNT;
  });
}

/**
 * Deletes the marked test transactions — only rows with both markers — and returns how many, with
 * the app's deletion rule (D-101): removed for good unless already uploaded, then marked deleted.
 */
export async function removeTestTransactions(
  db: DbClient,
  now: string = new Date().toISOString(),
): Promise<number> {
  assertDevelopment();
  return db.withTransaction(async (tx) => {
    const removed = await tx.run(
      `DELETE FROM transactions WHERE ${MARKED} AND synced_rev = 0`,
      MARKED_PARAMS,
    );
    const marked = await tx.run(
      `UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE ${MARKED}`,
      [now, now, ...MARKED_PARAMS],
    );
    return removed.changes + marked.changes;
  });
}

/** Result of timing the history query on the phone. */
export type QueryTiming = { slowestMs: number; runs: number };

/**
 * Times the history query (the database part of TC-HIS-12) for six typical filter sets, three
 * times each, and reports the slowest run. Drawing the screen is not included, which is why the
 * test also needs the by-eye check (D-67).
 */
export async function timeHistoryQueries(
  db: DbClient,
  now: Date = new Date(),
  clock: () => number = () => Date.now(),
): Promise<QueryTiming> {
  const expenseIds = (await listCategoriesForPicker(db, 'expense')).slice(0, 3).map((c) => c.id);
  const filterSets: HistoryFilters[] = [
    DEFAULT_HISTORY_FILTERS,
    { ...DEFAULT_HISTORY_FILTERS, range: 'thisMonth' },
    { ...DEFAULT_HISTORY_FILTERS, type: 'expense', categoryIds: expenseIds },
    { ...DEFAULT_HISTORY_FILTERS, range: 'last3Months', sort: 'highest' },
    { ...DEFAULT_HISTORY_FILTERS, search: 'lunch' },
    {
      search: 'uber',
      type: 'expense',
      categoryIds: expenseIds,
      range: 'last3Months',
      sort: 'oldest',
    },
  ];
  let slowestMs = 0;
  let runs = 0;
  for (let round = 0; round < 3; round += 1) {
    for (const filters of filterSets) {
      const start = clock();
      await loadHistory(db, filters, now);
      slowestMs = Math.max(slowestMs, clock() - start);
      runs += 1;
    }
  }
  return { slowestMs: Math.round(slowestMs), runs };
}
