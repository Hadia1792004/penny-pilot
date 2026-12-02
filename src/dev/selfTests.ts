import type { DbClient } from '@/db/client';
import { getSchemaVersion, runMigrations } from '@/db/migrate';
import { writeDatabaseCopy } from '@/db/migrationBackup';
import { MIGRATIONS } from '@/db/migrations';
import { DEFAULT_CATEGORY_UIDS } from '@/db/migrations/002_sync_groundwork';
import { upsertBudgetRecord } from '@/db/repositories/budgetRepository';
import { getCategoryById } from '@/db/repositories/categoryRepository';
import {
  deleteTransaction,
  getTransactionById,
  insertTransaction,
  sumAllByType,
  type TransactionValues,
} from '@/db/repositories/transactionRepository';
import { DEFAULT_CATEGORY_SEED } from '@/db/seed';
import { resetAllData } from '@/features/settings/services/resetService';

import { ADAPTER_CONTRACT, check, rejectsWithCode, same } from './adapterContract';

/**
 * On-device database self-tests (TESTING_STRATEGY.md §4.4, UI_UX_AND_BRANDING.md §5.12): the
 * migrations, constraints and triggers checked against the phone's real expo-sqlite, followed by
 * the adapter contract (APP_ARCHITECTURE.md §4.2). They run on a separate temporary database, never
 * on the user's data — including DEV-15, which resets that temporary database.
 */

export type SelfTestContext = {
  client: DbClient;
  /** Closes and reopens the same database file; the context's client is replaced. */
  reopen: () => Promise<void>;
  /** Where DEV-17 writes its copy of the self-test database; `null` if the file has no path. */
  copyPath: string | null;
};

export type SelfTest = {
  id: string;
  name: string;
  run: (context: SelfTestContext) => Promise<void>;
};

/** SQLite 3.37 added STRICT tables (DATABASE_DESIGN.md §8). */
const MIN_SQLITE = [3, 37] as const;

const NOW = '2026-01-01T00:00:00.000Z';

/** A UUID v4 in lower-case text (D-101). */
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

async function categoryIdByKey(client: DbClient, key: string): Promise<number> {
  const row = await client.getFirst<{ id: number }>(
    'SELECT id FROM categories WHERE default_key = ?',
    [key],
  );
  check(row !== null, `default category ${key} exists`);
  return row?.id ?? 0;
}

async function addCategory(client: DbClient, name: string): Promise<number> {
  const result = await client.run(
    `INSERT INTO categories (name, type, icon, color, created_at, updated_at)
     VALUES (?, 'expense', 'barbell-outline', 'cat.teal', ?, ?)`,
    [name, NOW, NOW],
  );
  return result.lastInsertRowId;
}

const expense = (categoryId: number, overrides: Partial<TransactionValues> = {}) => ({
  type: 'expense' as const,
  amountMinor: 125050,
  categoryId,
  date: '2026-11-12',
  note: 'Self-test',
  ...overrides,
});

export const SELF_TESTS: readonly SelfTest[] = [
  {
    id: 'DEV-01',
    name: 'SQLite version is 3.37 or newer (STRICT tables)',
    run: async ({ client }) => {
      const row = await client.getFirst<{ v: string }>('SELECT sqlite_version() AS v');
      const [major = 0, minor = 0] = String(row?.v).split('.').map(Number);
      check(
        major > MIN_SQLITE[0] || (major === MIN_SQLITE[0] && minor >= MIN_SQLITE[1]),
        `SQLite ${String(row?.v)} is older than 3.37`,
      );
    },
  },
  {
    id: 'DEV-02',
    name: 'Migrations run on an empty database',
    run: async ({ client }) => {
      same(await getSchemaVersion(client), 0, 'version before migrating');
      same(
        await runMigrations(client, MIGRATIONS, () => NOW),
        MIGRATIONS.length,
        'version reached',
      );
      const count = async (type: string) =>
        (
          await client.getFirst<{ n: number }>(
            "SELECT COUNT(*) AS n FROM sqlite_schema WHERE type = ? AND name NOT LIKE 'sqlite_%'",
            [type],
          )
        )?.n;
      // Migration 1: 4 tables, 6 indexes, 8 triggers; migration 2 adds 6 indexes, 10 triggers;
      // migration 3 adds the sync_state table and replaces two triggers (D-113); migration 4 adds
      // three triggers (D-122).
      same(await count('table'), 5, 'tables');
      same(await count('index'), 12, 'indexes');
      same(await count('trigger'), 21, 'triggers');
      same(
        (await client.getFirst<{ n: number }>('SELECT COUNT(*) AS n FROM categories'))?.n,
        13,
        'default categories',
      );
    },
  },
  {
    id: 'DEV-03',
    name: 'Foreign keys are enabled',
    run: async ({ client }) => {
      same(await client.getFirst('PRAGMA foreign_keys'), { foreign_keys: 1 }, 'foreign_keys');
    },
  },
  {
    id: 'DEV-04',
    name: 'An income and an expense read back unchanged',
    run: async ({ client }) => {
      const food = await categoryIdByKey(client, 'food_groceries');
      const salary = await categoryIdByKey(client, 'salary');
      const income = {
        type: 'income' as const,
        amountMinor: 5000000,
        categoryId: salary,
        date: '2026-11-01',
        note: null,
      };
      const ids = [
        await insertTransaction(client, income, NOW),
        await insertTransaction(client, expense(food), NOW),
      ];
      const stored = async (id: number | undefined) => {
        const record = id === undefined ? null : await getTransactionById(client, id);
        return (
          record && {
            type: record.type,
            amountMinor: record.amountMinor,
            categoryId: record.categoryId,
            date: record.date,
            note: record.note,
          }
        );
      };
      same(await stored(ids[0]), income, 'income read back');
      same(await stored(ids[1]), expense(food), 'expense read back');
    },
  },
  {
    id: 'DEV-05',
    name: 'Type mismatch is rejected (CATEGORY_TYPE_MISMATCH)',
    run: async ({ client }) => {
      const salary = await categoryIdByKey(client, 'salary');
      await rejectsWithCode(
        insertTransaction(client, expense(salary), NOW),
        'CATEGORY_TYPE_MISMATCH',
        'expense in an income category',
      );
    },
  },
  {
    id: 'DEV-06',
    name: 'Amount 0, negative, decimal and above the maximum are rejected',
    run: async ({ client }) => {
      const food = await categoryIdByKey(client, 'food_groceries');
      for (const amountMinor of [0, -500, 10000000000]) {
        await rejectsWithCode(
          insertTransaction(client, expense(food, { amountMinor }), NOW),
          'CHECK',
          `amount ${amountMinor}`,
        );
      }
      // STRICT tables refuse a REAL value in an INTEGER column.
      await rejectsWithCode(
        insertTransaction(client, expense(food, { amountMinor: 12.5 }), NOW),
        'UNKNOWN',
        'decimal amount',
      );
    },
  },
  {
    id: 'DEV-07',
    name: 'Invalid dates are rejected',
    run: async ({ client }) => {
      const food = await categoryIdByKey(client, 'food_groceries');
      for (const date of ['2026-02-30', '2026-13-01', '1999-12-31']) {
        await rejectsWithCode(
          insertTransaction(client, expense(food, { date }), NOW),
          'CHECK',
          `date ${date}`,
        );
      }
    },
  },
  {
    id: 'DEV-08',
    name: 'An archived category is rejected for new transactions',
    run: async ({ client }) => {
      const archived = await addCategory(client, 'Self-test archived');
      await client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [archived]);
      await rejectsWithCode(
        insertTransaction(client, expense(archived), NOW),
        'CATEGORY_ARCHIVED',
        'archived category',
      );
    },
  },
  {
    id: 'DEV-09',
    name: 'A used or default category cannot be deleted',
    run: async ({ client }) => {
      const used = await addCategory(client, 'Self-test used');
      await insertTransaction(client, expense(used), NOW);
      await rejectsWithCode(
        client.run('DELETE FROM categories WHERE id = ?', [used]),
        'FOREIGN_KEY',
        'used category',
      );
      const food = await categoryIdByKey(client, 'food_groceries');
      await rejectsWithCode(
        client.run('DELETE FROM categories WHERE id = ?', [food]),
        'DEFAULT_CATEGORY_NOT_DELETABLE',
        'default category',
      );
    },
  },
  {
    id: 'DEV-10',
    name: 'A category type change is rejected',
    run: async ({ client }) => {
      const food = await categoryIdByKey(client, 'food_groceries');
      await rejectsWithCode(
        client.run("UPDATE categories SET type = 'income' WHERE id = ?", [food]),
        'CATEGORY_TYPE_IMMUTABLE',
        'type change',
      );
      same((await getCategoryById(client, food))?.type, 'expense', 'type after the attempt');
    },
  },
  {
    id: 'DEV-11',
    name: 'Budget history returns the limit in effect for each month',
    run: async ({ client }) => {
      // DATABASE_DESIGN.md §5.3: set in January, changed in March, removed in June, set in August.
      for (const [month, amount] of [
        ['2026-01', 1000000],
        ['2026-03', 1200000],
        ['2026-06', null],
        ['2026-08', 900000],
      ] as const) {
        await client.run(
          `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
           VALUES (NULL, ?, ?, ?, ?)`,
          [month, amount, NOW, NOW],
        );
      }
      const limitFor = async (month: string) =>
        (
          await client.getFirst<{ amount_minor: number | null }>(
            `SELECT amount_minor FROM budgets
             WHERE category_id IS NULL AND effective_month <= ?
             ORDER BY effective_month DESC LIMIT 1`,
            [month],
          )
        )?.amount_minor ?? null;
      same(await limitFor('2025-12'), null, 'before the first budget');
      same(await limitFor('2026-02'), 1000000, 'February');
      same(await limitFor('2026-03'), 1200000, 'March');
      same(await limitFor('2026-07'), null, 'July (removed)');
      same(await limitFor('2026-09'), 900000, 'September');
    },
  },
  {
    id: 'DEV-12',
    name: 'Budget months are unique and the upsert works',
    run: async ({ client }) => {
      const food = await categoryIdByKey(client, 'food_groceries');
      const insert = (month: string, amount: number) =>
        client.run(
          `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?)`,
          [food, month, amount, NOW, NOW],
        );
      await insert('2026-11', 800000);
      await rejectsWithCode(insert('2026-11', 900000), 'UNIQUE', 'duplicate category month');
      await client.run(
        `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (category_id, effective_month) WHERE category_id IS NOT NULL
         DO UPDATE SET amount_minor = excluded.amount_minor, updated_at = excluded.updated_at`,
        [food, '2026-11', 950000, NOW, NOW],
      );
      same(
        await client.getAll(
          "SELECT amount_minor FROM budgets WHERE category_id = ? AND effective_month = '2026-11'",
          [food],
        ),
        [{ amount_minor: 950000 }],
        'after the upsert',
      );
    },
  },
  {
    id: 'DEV-13',
    name: 'A failing multi-step write leaves no partial changes',
    run: async ({ client }) => {
      const food = await categoryIdByKey(client, 'food_groceries');
      const count = async () =>
        (await client.getFirst<{ n: number }>('SELECT COUNT(*) AS n FROM transactions'))?.n;
      const before = await count();
      await rejectsWithCode(
        client.withTransaction(async (tx) => {
          await insertTransaction(tx, expense(food), NOW);
          await insertTransaction(tx, expense(food, { amountMinor: 0 }), NOW);
        }),
        'CHECK',
        'second step',
      );
      same(await count(), before, 'transactions after the rollback');
    },
  },
  {
    id: 'DEV-14',
    name: 'Data is still there after closing and reopening the file',
    run: async (context) => {
      const food = await categoryIdByKey(context.client, 'food_groceries');
      const id = await insertTransaction(
        context.client,
        expense(food, { note: 'Survives reopen' }),
        NOW,
      );
      await context.reopen();
      same(
        (await getTransactionById(context.client, id))?.note,
        'Survives reopen',
        'note after reopening',
      );
      same(
        await context.client.getFirst('PRAGMA foreign_keys'),
        { foreign_keys: 1 },
        'foreign keys after reopening',
      );
    },
  },
  {
    id: 'DEV-15',
    name: 'Reset restores the 13 defaults, including a renamed default',
    run: async ({ client }) => {
      // The renamed-default edge case (§8.2 step 4): Shopping takes Transportation's name.
      const transportation = await categoryIdByKey(client, 'transportation');
      const shopping = await categoryIdByKey(client, 'shopping');
      await client.run('UPDATE categories SET name = ? WHERE id = ?', ['Commute', transportation]);
      await client.run('UPDATE categories SET name = ? WHERE id = ?', ['Transportation', shopping]);
      await client.run('UPDATE categories SET is_archived = 1 WHERE default_key = ?', [
        'healthcare',
      ]);
      const gym = await addCategory(client, 'Reset gym');
      await insertTransaction(client, expense(gym), NOW);
      // A budget on the custom category: only deletable after the budgets (D-53).
      await upsertBudgetRecord(
        client,
        { categoryId: gym, month: '2026-11', amountMinor: 500000 },
        NOW,
      );
      await upsertBudgetRecord(
        client,
        { categoryId: null, month: '2026-11', amountMinor: 900000 },
        NOW,
      );
      const settingsBefore = await client.getAll('SELECT key, value FROM settings ORDER BY key');

      await resetAllData(client, NOW);

      same(
        await client.getFirst('SELECT COUNT(*) AS n FROM transactions'),
        { n: 0 },
        'transactions',
      );
      same(await client.getFirst('SELECT COUNT(*) AS n FROM budgets'), { n: 0 }, 'budgets');
      same(
        await client.getAll(
          `SELECT default_key AS defaultKey, name, type, icon, color, sort_order AS sortOrder,
                  is_archived AS archived FROM categories ORDER BY sort_order`,
        ),
        DEFAULT_CATEGORY_SEED.map((seed) => ({ ...seed, archived: 0 })),
        'the 13 default categories',
      );
      same(
        await client.getAll('SELECT key, value FROM settings ORDER BY key'),
        settingsBefore,
        'settings unchanged',
      );
    },
  },
  {
    id: 'DEV-16',
    name: 'Integrity and foreign-key checks pass',
    run: async ({ client }) => {
      same(await client.getAll('PRAGMA integrity_check'), [{ integrity_check: 'ok' }], 'integrity');
      same(await client.getAll('PRAGMA foreign_key_check'), [], 'foreign keys');
    },
  },
  {
    id: 'DEV-17',
    name: 'Migration 2: global ids, fixed default ids, and the pre-migration copy',
    run: async ({ client, copyPath }) => {
      const defaults = await client.getAll<{ defaultKey: string; uid: string }>(
        'SELECT default_key AS defaultKey, uid FROM categories WHERE is_default = 1',
      );
      same(defaults.length, 13, 'default categories');
      for (const { defaultKey, uid } of defaults) {
        same(uid, DEFAULT_CATEGORY_UIDS[defaultKey], `fixed id of ${defaultKey}`);
      }
      const first = await addCategory(client, 'Id check one');
      const second = await addCategory(client, 'Id check two');
      const ids = await client.getAll<{ uid: string }>(
        'SELECT uid FROM categories WHERE id IN (?, ?) ORDER BY id',
        [first, second],
      );
      check(
        ids.length === 2 && ids.every(({ uid }) => UUID_V4.test(uid)),
        'new rows get UUID v4 ids',
      );
      check(ids[0]?.uid !== ids[1]?.uid, 'ids are unique');

      // The backup step the app runs before migrating, on the phone's real expo-sqlite.
      check(copyPath !== null, 'the self-test database has a file path');
      if (copyPath === null) return;
      same(await writeDatabaseCopy(client, copyPath), 'created', 'first copy');
      same(await writeDatabaseCopy(client, copyPath), 'kept', 'an existing copy is kept');
      await client.run('ATTACH DATABASE ? AS selftest_copy', [copyPath]);
      try {
        same(
          await client.getFirst('SELECT COUNT(*) AS n FROM selftest_copy.categories'),
          await client.getFirst('SELECT COUNT(*) AS n FROM main.categories'),
          'the copy holds the same categories',
        );
      } finally {
        await client.run('DETACH DATABASE selftest_copy');
      }
    },
  },
  {
    id: 'DEV-18',
    name: 'Deleting: never-synced rows go, synced rows are marked deleted and hidden',
    run: async ({ client }) => {
      const food = await categoryIdByKey(client, 'food_groceries');
      const local = await insertTransaction(client, expense(food, { amountMinor: 1100 }), NOW);
      same(await deleteTransaction(client, local, NOW), 1, 'never-synced delete');
      same(
        await client.getFirst('SELECT COUNT(*) AS n FROM transactions WHERE id = ?', [local]),
        { n: 0 },
        'never-synced row removed for good',
      );

      const synced = await insertTransaction(client, expense(food, { amountMinor: 2200 }), NOW);
      await client.run('UPDATE transactions SET synced_rev = change_rev WHERE id = ?', [synced]);
      const totalBefore = await sumAllByType(client);
      const later = '2026-01-02T00:00:00.000Z';
      same(await deleteTransaction(client, synced, later), 1, 'synced delete');
      same(
        await client.getFirst(
          'SELECT deleted_at AS deletedAt, change_rev > synced_rev AS pending FROM transactions WHERE id = ?',
          [synced],
        ),
        { deletedAt: later, pending: 1 },
        'synced row marked deleted and waiting to upload',
      );
      same(await getTransactionById(client, synced), null, 'marked row is not read');
      same(
        (await sumAllByType(client)).expenseMinor,
        totalBefore.expenseMinor - 2200,
        'marked row not counted',
      );
    },
  },
  {
    id: 'DEV-19',
    name: 'A held row is never released and stays held when edited (LOCAL_ONLY_KEPT)',
    run: async ({ client }) => {
      const food = await categoryIdByKey(client, 'food_groceries');
      const id = await insertTransaction(client, expense(food, { amountMinor: 3300 }), NOW);
      // Only migration 4 holds rows in the app; the self-test database holds one directly.
      await client.run('UPDATE transactions SET local_only = 1 WHERE id = ?', [id]);
      await rejectsWithCode(
        client.run('UPDATE transactions SET local_only = 0 WHERE id = ?', [id]),
        'LOCAL_ONLY_KEPT',
        'releasing a held row',
      );
      await client.run('UPDATE transactions SET amount_minor = 4400 WHERE id = ?', [id]);
      same(
        await client.getFirst('SELECT local_only AS held FROM transactions WHERE id = ?', [id]),
        { held: 1 },
        'still held after an edit',
      );
    },
  },
];

/** What the Diagnostics screen needs from a temporary database. */
export type SelfTestDatabase = {
  /** Removes any leftover file, then opens a new empty database with the start-up PRAGMAs. */
  open: () => Promise<DbClient>;
  /** Closes and reopens the same file (start-up PRAGMAs applied again). */
  reopen: () => Promise<DbClient>;
  /** Closes and deletes the file (and DEV-17's copy); resolves `false` if it could not be deleted. */
  dispose: () => Promise<boolean>;
  /** Where DEV-17 may write a copy, next to the open file; `null` if there is no file path. */
  copyPath: () => string | null;
};

export type SelfTestResult = { id: string; name: string; passed: boolean; message?: string };

export type SelfTestReport = {
  results: SelfTestResult[];
  passed: number;
  total: number;
  sqliteVersion: string;
  /** False if the temporary file could not be deleted afterwards. */
  cleanedUp: boolean;
};

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Runs every self-test, then the adapter contract, on a fresh temporary database. Each test is
 * isolated by try/catch: a failure is reported and the run continues. The database is always
 * closed and deleted at the end.
 */
export async function runSelfTests(database: SelfTestDatabase): Promise<SelfTestReport> {
  const results: SelfTestResult[] = [];
  let sqliteVersion = 'unknown';
  let cleanedUp = false;
  try {
    const context: SelfTestContext = {
      client: await database.open(),
      reopen: async () => {
        context.client = await database.reopen();
      },
      copyPath: database.copyPath(),
    };
    const version = await context.client.getFirst<{ v: string }>('SELECT sqlite_version() AS v');
    sqliteVersion = version?.v ?? 'unknown';
    const cases = [
      ...SELF_TESTS,
      ...ADAPTER_CONTRACT.map((contract) => ({
        id: contract.id,
        name: contract.name,
        run: ({ client }: SelfTestContext) => contract.run(client),
      })),
    ];
    for (const test of cases) {
      try {
        await test.run(context);
        results.push({ id: test.id, name: test.name, passed: true });
      } catch (error) {
        results.push({ id: test.id, name: test.name, passed: false, message: messageOf(error) });
      }
    }
  } catch (error) {
    results.push({
      id: 'OPEN',
      name: 'Open the temporary database',
      passed: false,
      message: messageOf(error),
    });
  } finally {
    cleanedUp = await database.dispose();
  }
  const passed = results.filter((result) => result.passed).length;
  return { results, passed, total: results.length, sqliteVersion, cleanedUp };
}
