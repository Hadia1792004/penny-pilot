import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { DbClient } from '@/db/client';
import { getSchemaVersion, runMigrations } from '@/db/migrate';
import { backupBeforeMigration, migrationBackupName } from '@/db/migrationBackup';
import { MIGRATIONS } from '@/db/migrations';

import {
  addCustomCategory,
  categoryId,
  FIXED_NOW,
  insertBudget,
  insertTransaction,
  openMigratedDb,
} from './fixtures';
import { openNodeDb, type NodeDb } from './nodeClient';

/**
 * Migration 4 — held records (DATABASE_DESIGN.md §8.6, D-122): a version-3 database upgrades with
 * every value unchanged; only rows still waiting to upload in a database that belongs to an
 * account are held; nothing can release a held row; the copy made first.
 */

const TABLES = ['categories', 'transactions', 'budgets'] as const;
type Table = (typeof TABLES)[number];
const VERSION_3 = MIGRATIONS.slice(0, 3);

let directory: string;
const opened: NodeDb[] = [];

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'hisaab-migration4-'));
});

afterEach(() => {
  for (const db of opened.splice(0)) db.close();
  rmSync(directory, { recursive: true, force: true });
});

async function openAt(path?: string): Promise<NodeDb> {
  const db = await openNodeDb(path);
  opened.push(db);
  return db;
}

/** Every row of every table, ordered, without `local_only` (which migration 4 adds). */
async function rows(client: DbClient) {
  const result: Record<string, unknown[]> = {};
  for (const table of [...TABLES, 'settings', 'sync_state']) {
    const all = await client.getAll<Record<string, unknown>>(
      `SELECT * FROM ${table} ORDER BY ${table === 'settings' || table === 'sync_state' ? 'key' : 'id'}`,
    );
    result[table] = all.map(({ local_only: _held, ...rest }) => rest);
  }
  return result;
}

async function heldUids(client: DbClient, table: Table): Promise<string[]> {
  const held = await client.getAll<{ uid: string }>(
    `SELECT uid FROM ${table} WHERE local_only = 1 ORDER BY id`,
  );
  return held.map((row) => row.uid);
}

async function uidsWhere(client: DbClient, table: Table, where: string): Promise<string[]> {
  const found = await client.getAll<{ uid: string }>(
    `SELECT uid FROM ${table} WHERE ${where} ORDER BY id`,
  );
  return found.map((row) => row.uid);
}

/** Marks every row as uploaded at cloud version 1, as a finished sync leaves them. */
async function markAllSynced(client: DbClient) {
  for (const table of TABLES) {
    await client.run(`UPDATE ${table} SET synced_rev = change_rev, cloud_version = 1`);
  }
}

/**
 * A version-3 database in use. Synced: the defaults, Gym, two transactions and a budget. Waiting
 * to upload: a new category, transaction and budget, an edited synced transaction, a deleted
 * synced transaction (marker) and a renamed default.
 */
async function populatedVersion3(path?: string): Promise<NodeDb> {
  const db = await openAt(path);
  const { client } = db;
  await runMigrations(client, VERSION_3, () => FIXED_NOW);
  const food = await categoryId(client, 'food_groceries');
  const gym = await addCustomCategory(client, 'Gym');
  await insertTransaction(client, { categoryId: food, note: 'Synced, unchanged' });
  const edited = (await insertTransaction(client, { categoryId: gym, note: 'Synced, then edited' }))
    .lastInsertRowId;
  const deleted = (
    await insertTransaction(client, { categoryId: food, note: 'Synced, then deleted' })
  ).lastInsertRowId;
  await insertBudget(client, food, '2026-10');
  await markAllSynced(client);

  await client.run("UPDATE transactions SET note = 'Edited offline' WHERE id = ?", [edited]);
  await client.run("UPDATE transactions SET deleted_at = '2026-11-12T10:00:00.000Z' WHERE id = ?", [
    deleted,
  ]);
  await client.run("UPDATE categories SET name = 'Groceries' WHERE default_key = 'food_groceries'");
  const rent = await addCustomCategory(client, 'Rent');
  await insertTransaction(client, { categoryId: rent, note: 'Never uploaded' });
  await insertBudget(client, rent, '2026-11');
  return db;
}

async function claim(client: DbClient, uid = 'account-uid-1') {
  await client.run("INSERT INTO sync_state (key, value) VALUES ('account_uid', ?)", [uid]);
}

describe('migration 4 on a new database', () => {
  it('reaches version 4 with nothing held and the three triggers in place', async () => {
    const db = await openMigratedDb();
    opened.push(db);
    const { client } = db;

    expect(await getSchemaVersion(client)).toBe(4);
    for (const table of TABLES) {
      expect(await heldUids(client, table)).toEqual([]);
    }
    const triggers = await client.getAll<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE '%local_only_kept' ORDER BY name",
    );
    expect(triggers.map((t) => t.name)).toEqual([
      'trg_budgets_local_only_kept',
      'trg_categories_local_only_kept',
      'trg_transactions_local_only_kept',
    ]);
  });
});

describe('migration 4 on an existing database', () => {
  it('without an account: holds nothing and changes no value', async () => {
    const { client } = await populatedVersion3();
    const before = await rows(client);

    await expect(runMigrations(client, MIGRATIONS, () => FIXED_NOW)).resolves.toBe(4);

    expect(await rows(client)).toEqual(before);
    for (const table of TABLES) {
      expect(await heldUids(client, table)).toEqual([]);
    }
  });

  it('owned by an account: holds exactly the rows waiting to upload, every value unchanged', async () => {
    const { client } = await populatedVersion3();
    await claim(client);
    const before = await rows(client);
    const pending: Record<Table, string[]> = {
      categories: await uidsWhere(client, 'categories', 'change_rev > synced_rev'),
      transactions: await uidsWhere(client, 'transactions', 'change_rev > synced_rev'),
      budgets: await uidsWhere(client, 'budgets', 'change_rev > synced_rev'),
    };
    // The fixture really has both kinds of row in every table.
    expect(pending.categories).toHaveLength(2);
    expect(pending.transactions).toHaveLength(3);
    expect(pending.budgets).toHaveLength(1);

    await runMigrations(client, MIGRATIONS, () => FIXED_NOW);

    expect(await rows(client)).toEqual(before);
    for (const table of TABLES) {
      expect(await heldUids(client, table)).toEqual(pending[table]);
      // Rows already uploaded (change_rev = synced_rev) are never held.
      expect(await uidsWhere(client, table, 'change_rev = synced_rev AND local_only = 1')).toEqual(
        [],
      );
    }
  });

  it('holds the renamed default category and the deletion marker too (decision C)', async () => {
    const { client } = await populatedVersion3();
    await claim(client);

    await runMigrations(client, MIGRATIONS, () => FIXED_NOW);

    expect(
      await client.getAll(
        "SELECT name, local_only FROM categories WHERE default_key = 'food_groceries'",
      ),
    ).toEqual([{ name: 'Groceries', local_only: 1 }]);
    expect(
      await client.getAll('SELECT note, local_only FROM transactions WHERE deleted_at IS NOT NULL'),
    ).toEqual([{ note: 'Synced, then deleted', local_only: 1 }]);
  });

  it('writes hisaab-backup-v3.db first, holding the version-3 data', async () => {
    const path = join(directory, 'hisaab.db');
    const { client } = await populatedVersion3(path);
    await claim(client);
    const before = await rows(client);

    await runMigrations(
      client,
      MIGRATIONS,
      () => FIXED_NOW,
      (fromVersion) => backupBeforeMigration(client, path, fromVersion),
    );

    const backupPath = join(directory, migrationBackupName(3));
    expect(existsSync(backupPath)).toBe(true);
    const copy = await openAt(backupPath);
    expect(await getSchemaVersion(copy.client)).toBe(3);
    expect(await rows(copy.client)).toEqual(before);
    const columns = await copy.client.getAll<{ name: string }>(
      "SELECT name FROM pragma_table_info('transactions')",
    );
    expect(columns.map((c) => c.name)).not.toContain('local_only');
  });
});

describe('LOCAL_ONLY_KEPT: a held row is never released', () => {
  async function ownedVersion4() {
    const { client } = await populatedVersion3();
    await claim(client);
    await runMigrations(client, MIGRATIONS, () => FIXED_NOW);
    return client;
  }

  it.each(TABLES)('refuses clearing local_only in %s', async (table) => {
    const client = await ownedVersion4();

    await expect(
      client.run(`UPDATE ${table} SET local_only = 0 WHERE local_only = 1`),
    ).rejects.toMatchObject({ code: 'LOCAL_ONLY_KEPT' });
    expect((await heldUids(client, table)).length).toBeGreaterThan(0);
  });

  it('keeps a held row held when it is edited, counting the edit as usual', async () => {
    const client = await ownedVersion4();
    const row = await client.getFirst<{ id: number; change_rev: number }>(
      "SELECT id, change_rev FROM transactions WHERE note = 'Never uploaded'",
    );
    if (!row) throw new Error('fixture row missing');

    await client.run("UPDATE transactions SET note = 'Edited again' WHERE id = ?", [row.id]);

    expect(
      await client.getFirst('SELECT local_only, change_rev FROM transactions WHERE id = ?', [
        row.id,
      ]),
    ).toEqual({ local_only: 1, change_rev: row.change_rev + 1 });
  });

  it('rejects values other than 0 and 1 (CHECK)', async () => {
    const client = await ownedVersion4();

    await expect(
      client.run("UPDATE transactions SET local_only = 2 WHERE note = 'Synced, unchanged'"),
    ).rejects.toMatchObject({ code: 'CHECK' });
  });

  it('later migrations keep every held row held (guard for migrations after 4)', async () => {
    const client = await ownedVersion4();
    const held = {
      categories: await heldUids(client, 'categories'),
      transactions: await heldUids(client, 'transactions'),
      budgets: await heldUids(client, 'budgets'),
    };

    await runMigrations(client, MIGRATIONS, () => FIXED_NOW);

    for (const table of TABLES) {
      expect(await heldUids(client, table)).toEqual(held[table]);
    }
    expect(await getSchemaVersion(client)).toBe(MIGRATIONS.length);
  });
});

describe('only migration 4 assigns local_only', () => {
  const root = join(__dirname, '..', '..');
  const sources = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return sources(path);
      return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });

  it('no other source file sets or inserts local_only', () => {
    const offenders = [...sources(join(root, 'src')), ...sources(join(root, 'app'))]
      .filter((path) => !path.endsWith('004_local_only.ts'))
      // DEV-19 holds a row in the temporary self-test database, never in the user's data.
      .filter((path) => !path.endsWith(join('src', 'dev', 'selfTests.ts')))
      .filter((path) => {
        const text = readFileSync(path, 'utf8');
        return (
          /\bSET\b(?:(?!\bWHERE\b)[^;`])*?\blocal_only\s*=/is.test(text) ||
          /INSERT\s+INTO[^;`]*?\blocal_only\b/is.test(text)
        );
      });

    expect(offenders).toEqual([]);
  });
});
