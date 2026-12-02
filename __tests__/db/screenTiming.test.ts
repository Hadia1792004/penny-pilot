import { SeedError, seedTestTransactions } from '@/dev/historySeed';
import { LOAD_TARGET_MS, timeScreenLoads, TIMING_NOTE, TIMING_ROUNDS } from '@/dev/screenTiming';

import { openMigratedDb } from './fixtures';
import type { NodeDb } from './nodeClient';

/**
 * Screen-load timing (Phase 8 task 3, NFR-17, D-102, D-103) on real SQLite: every item is timed
 * three times with the slowest counting, and timing a save leaves the user's data as it was.
 */

/** "Today" for these tests: 18 November 2026, local time. */
const NOW = new Date(2026, 10, 18, 12, 0);

const LABELS = [
  'Home (this month)',
  'Home (last month)',
  'Transactions',
  'Budgets (this month)',
  'Reports (Month)',
  'Reports (Week)',
  'Manage Categories',
  'Saving a transaction',
];

/** Timed items per round: the loaders and the save. */
const ITEMS_PER_ROUND = LABELS.length;

let db: NodeDb;

beforeEach(async () => {
  db = await openMigratedDb();
});

afterEach(() => {
  db.close();
});

const rejection = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('expected a rejection');
    },
    (error: unknown) => error,
  );

/**
 * A fake clock: measurement `m` (two readings, start and end) takes `duration(m)` ms. Measurements
 * are numbered in the order they run, `ITEMS_PER_ROUND` per round.
 */
function fakeClock(duration: (measurement: number) => number): () => number {
  let readings = 0;
  let time = 0;
  return () => {
    if (readings % 2 === 1) time += duration(Math.floor(readings / 2));
    readings += 1;
    return time;
  };
}

/** Everything a timing run must leave unchanged. */
const snapshot = () =>
  db.client.getFirst<{ n: number; total: number | null; noted: number }>(
    `SELECT COUNT(*) AS n, SUM(amount_minor) AS total,
            SUM(note = ?) AS noted
     FROM transactions`,
    [TIMING_NOTE],
  );

describe('timeScreenLoads', () => {
  it('times every screen and the save three times; the slowest run counts', async () => {
    await seedTestTransactions(db.client, NOW);
    // Round 1 takes 10 ms per item, round 2 30 ms, round 3 20 ms: the slowest is round 2.
    const perRound = [10, 30, 20];
    const clock = fakeClock((m) => perRound[Math.floor(m / ITEMS_PER_ROUND)] ?? 0);

    const result = await timeScreenLoads(db.client, NOW, clock);

    expect(result.rounds).toBe(TIMING_ROUNDS);
    expect(result.items).toEqual(
      LABELS.map((label) => ({ label, slowestMs: 30, withinTarget: true })),
    );
  });

  it(`counts exactly ${LOAD_TARGET_MS} ms as within the target and 1 ms more as over`, async () => {
    // The save (the last item of each round) takes 301 ms; everything else exactly 300 ms.
    const clock = fakeClock((m) =>
      m % ITEMS_PER_ROUND === ITEMS_PER_ROUND - 1 ? LOAD_TARGET_MS + 1 : LOAD_TARGET_MS,
    );

    const { items } = await timeScreenLoads(db.client, NOW, clock);

    expect(items.filter((item) => item.withinTarget)).toHaveLength(ITEMS_PER_ROUND - 1);
    expect(items.at(-1)).toEqual({
      label: 'Saving a transaction',
      slowestMs: LOAD_TARGET_MS + 1,
      withinTarget: false,
    });
  });

  it("leaves the user's data unchanged: every timing save is removed for good", async () => {
    await seedTestTransactions(db.client, NOW);
    const before = await snapshot();

    const result = await timeScreenLoads(db.client, NOW);

    expect(result.items.map((item) => item.label)).toEqual(LABELS);
    for (const item of result.items) expect(item.slowestMs).toBeGreaterThanOrEqual(0);
    await expect(snapshot()).resolves.toEqual(before);
    // Removed, not marked deleted (never synced, D-101).
    await expect(
      db.client.getFirst('SELECT COUNT(*) AS n FROM transactions WHERE note = ?', [TIMING_NOTE]),
    ).resolves.toEqual({ n: 0 });
  });

  it('still deletes the timing save when timing fails after saving', async () => {
    const before = await snapshot();
    let readings = 0;
    // Reading 16 is the end of the first save (after 7 loads × 2 readings and its start).
    const clock = () => {
      readings += 1;
      if (readings === 16) throw new Error('clock failed');
      return 0;
    };

    await expect(timeScreenLoads(db.client, NOW, clock)).rejects.toThrow('clock failed');

    await expect(snapshot()).resolves.toEqual(before);
  });

  it('refuses when every category is archived, without writing', async () => {
    await db.client.run('UPDATE categories SET is_archived = 1');
    const before = await snapshot();

    const error = await rejection(timeScreenLoads(db.client, NOW));

    expect((error as SeedError).code).toBe('NO_ACTIVE_CATEGORIES');
    await expect(snapshot()).resolves.toEqual(before);
  });

  it('never runs in a release build', async () => {
    const globals = globalThis as { __DEV__?: boolean };
    const previous = globals.__DEV__;
    globals.__DEV__ = false;
    try {
      const error = await rejection(timeScreenLoads(db.client, NOW));
      expect(error).toBeInstanceOf(SeedError);
      expect((error as SeedError).code).toBe('NOT_DEVELOPMENT');
    } finally {
      globals.__DEV__ = previous;
    }
    await expect(snapshot()).resolves.toEqual({ n: 0, total: null, noted: null });
  });
});
