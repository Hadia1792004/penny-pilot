import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { DbClient } from '@/db/client';
import { getSchemaVersion, runMigrations, type Migration } from '@/db/migrate';
import {
  backupBeforeMigration,
  migrationBackupName,
  MigrationBackupError,
  siblingPath,
  writeDatabaseCopy,
} from '@/db/migrationBackup';
import { MIGRATIONS } from '@/db/migrations';
import { migration001 } from '@/db/migrations/001_initial';
import { DEFAULT_CATEGORY_UIDS, migration002 } from '@/db/migrations/002_sync_groundwork';

import { categoryId, FIXED_NOW, openMigratedDb } from './fixtures';
import { openNodeDb, type NodeDb } from './nodeClient';

/**
 * Migration 2 — sync groundwork (DATABASE_DESIGN.md §8.3, §9, D-101; TESTING_STRATEGY.md §4.3
 * DBT-MIG-04, DBT-MIG-07): a populated version-1 database upgrades with every value unchanged; a
 * failure rolls back completely; the backup copy; the new triggers.
 */

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const V1_COLUMNS = {
  categories:
    'id, name, type, icon, color, is_default, default_key, is_archived, sort_order, created_at, updated_at',
  transactions: 'id, type, amount_minor, category_id, date, note, created_at, updated_at',
  budgets: 'id, category_id, effective_month, amount_minor, created_at, updated_at',
  settings: 'key, value, updated_at',
} as const;
type Table = keyof typeof V1_COLUMNS;
const TABLES = Object.keys(V1_COLUMNS) as Table[];

let directory: string;
const opened: NodeDb[] = [];

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'hisaab-migration2-'));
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

/**
 * A version-1 database in use: renamed and archived defaults, custom categories, both types of
 * transactions with awkward notes (comma, quote, line break, Urdu, emoji, formula), 1,000 test
 * transactions, budget history with a removal marker, and changed settings.
 */
async function populatedVersion1(path?: string): Promise<NodeDb> {
  const db = await openAt(path);
  const client = db.client;
  await runMigrations(client, [migration001], () => FIXED_NOW);
  const food = await categoryId(client, 'food_groceries');
  const salary = await categoryId(client, 'salary');
  await client.run("UPDATE categories SET name = 'Commute' WHERE default_key = 'transportation'");
  await client.run("UPDATE categories SET is_archived = 1 WHERE default_key = 'healthcare'");
  const gym = (
    await client.run(
      `INSERT INTO categories (name, type, icon, color, sort_order, created_at, updated_at)
       VALUES ('Gym', 'expense', 'barbell-outline', 'cat.teal', 14, ?, ?)`,
      [FIXED_NOW, '2026-11-01T08:00:00.000Z'],
    )
  ).lastInsertRowId;
  await client.run(
    `INSERT INTO categories (name, type, icon, color, is_archived, sort_order, created_at, updated_at)
     VALUES ('Tutoring', 'income', 'school-outline', 'cat.indigo', 1, 15, ?, ?)`,
    [FIXED_NOW, FIXED_NOW],
  );
  const notes = [
    'Lunch, with "friends"',
    'Line one\nline two',
    'چائے اور سموسے',
    'Fuel ⛽',
    '=1+1',
    null,
  ];
  for (const [index, note] of notes.entries()) {
    await client.run(
      `INSERT INTO transactions (type, amount_minor, category_id, date, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        index === 0 ? 'income' : 'expense',
        index === 0 ? 9_999_999_999 : 1 + index * 12345,
        index === 0 ? salary : index % 2 === 0 ? gym : food,
        `2026-1${index % 2}-0${index + 1}`,
        note,
        `2026-10-0${index + 1}T10:00:00.000Z`,
        `2026-11-0${index + 1}T11:00:00.000Z`,
      ],
    );
  }
  await client.exec(`
    WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 1000)
    INSERT INTO transactions (type, amount_minor, category_id, date, note, created_at, updated_at)
    SELECT 'expense', i * 100, ${food}, date('2026-11-12', '-' || (i % 365) || ' days'),
           '[dev-seed] Test ' || i, '2000-01-01T00:00:00.000Z', '2000-01-01T00:00:00.000Z'
    FROM n;
  `);
  await client.run(
    `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
     VALUES (NULL, '2026-08', 2000000, ?, ?), (NULL, '2026-11', NULL, ?, ?),
            (?, '2026-09', 500000, ?, ?)`,
    [FIXED_NOW, FIXED_NOW, FIXED_NOW, FIXED_NOW, gym, FIXED_NOW, FIXED_NOW],
  );
  await client.run("UPDATE settings SET value = 'dark' WHERE key = 'theme'");
  await client.run("UPDATE settings SET value = '1' WHERE key = 'onboarding_complete'");
  return db;
}

/** Every version-1 column of every row, in id order. */
async function snapshot(client: DbClient): Promise<Record<Table, unknown[]>> {
  const result = {} as Record<Table, unknown[]>;
  for (const table of TABLES) {
    const order = table === 'settings' ? 'key' : 'id';
    result[table] = await client.getAll(
      `SELECT ${V1_COLUMNS[table]} FROM ${table} ORDER BY ${order}`,
    );
  }
  return result;
}

async function schemaObjects(client: DbClient) {
  return client.getAll('SELECT type, name, sql FROM sqlite_schema ORDER BY type, name');
}

describe('DBT-MIG-04: a populated version-1 database upgrades with its data unchanged', () => {
  it('keeps every value of every row and every setting', async () => {
    const { client } = await populatedVersion1();
    const before = await snapshot(client);

    await expect(runMigrations(client, MIGRATIONS, () => FIXED_NOW)).resolves.toBe(2);

    expect(await snapshot(client)).toEqual(before);
    expect(before.transactions).toHaveLength(1006);
  });

  it('keeps the totals, integrity and foreign keys', async () => {
    const { client } = await populatedVersion1();
    const totals = () =>
      client.getAll(
        `SELECT type, substr(date, 1, 7) AS month, COUNT(*) AS n, SUM(amount_minor) AS total
         FROM transactions GROUP BY type, month ORDER BY type, month`,
      );
    const before = await totals();

    await runMigrations(client, MIGRATIONS, () => FIXED_NOW);

    expect(await totals()).toEqual(before);
    await expect(client.getAll('PRAGMA integrity_check')).resolves.toEqual([
      { integrity_check: 'ok' },
    ]);
    await expect(client.getAll('PRAGMA foreign_key_check')).resolves.toEqual([]);
  });

  it('gives every row a unique UUID v4, the defaults their fixed ids, and fresh counters', async () => {
    const { client } = await populatedVersion1();
    await runMigrations(client, MIGRATIONS, () => FIXED_NOW);

    for (const table of ['categories', 'transactions', 'budgets']) {
      const rows = await client.getAll<{
        uid: string;
        deleted_at: string | null;
        change_rev: number;
        synced_rev: number;
      }>(`SELECT uid, deleted_at, change_rev, synced_rev FROM ${table}`);
      expect(rows.every((row) => UUID_V4.test(row.uid))).toBe(true);
      expect(new Set(rows.map((row) => row.uid)).size).toBe(rows.length);
      expect(rows.every((row) => row.deleted_at === null)).toBe(true);
      expect(rows.every((row) => row.change_rev === 1 && row.synced_rev === 0)).toBe(true);
    }
    const defaults = await client.getAll<{ default_key: string; uid: string }>(
      'SELECT default_key, uid FROM categories WHERE is_default = 1',
    );
    expect(Object.fromEntries(defaults.map((row) => [row.default_key, row.uid]))).toEqual(
      DEFAULT_CATEGORY_UIDS,
    );
  });

  it('gives the defaults the same fixed ids on a fresh install', async () => {
    const db = await openMigratedDb();
    opened.push(db);
    const { client } = db;

    const defaults = await client.getAll<{ default_key: string; uid: string }>(
      'SELECT default_key, uid FROM categories WHERE is_default = 1',
    );
    expect(Object.fromEntries(defaults.map((row) => [row.default_key, row.uid]))).toEqual(
      DEFAULT_CATEGORY_UIDS,
    );
  });
});

describe('DBT-MIG-03 for migration 2: a failure rolls back completely', () => {
  it('keeps version 1, the schema and every value when the last step fails', async () => {
    const { client } = await populatedVersion1();
    const before = { data: await snapshot(client), schema: await schemaObjects(client) };
    const failing: Migration = {
      version: 2,
      up: async (tx, now) => {
        await migration002.up(tx, now);
        throw new Error('injected failure after every step of migration 2');
      },
    };

    await expect(runMigrations(client, [migration001, failing])).rejects.toThrow(
      'injected failure',
    );

    expect(await getSchemaVersion(client)).toBe(1);
    expect(await schemaObjects(client)).toEqual(before.schema);
    expect(await snapshot(client)).toEqual(before.data);
  });
});

describe('DBT-MIG-07: the copy made before migrating', () => {
  const backupHook = (client: DbClient, databasePath: string) => (fromVersion: number) =>
    backupBeforeMigration(client, databasePath, fromVersion);

  it('writes hisaab-backup-v1.db next to the database, holding the version-1 data', async () => {
    const path = join(directory, 'hisaab.db');
    const { client } = await populatedVersion1(path);
    const before = await snapshot(client);

    await runMigrations(client, MIGRATIONS, () => FIXED_NOW, backupHook(client, path));

    const backupPath = join(directory, migrationBackupName(1));
    expect(existsSync(backupPath)).toBe(true);
    const copy = await openAt(backupPath);
    expect(await getSchemaVersion(copy.client)).toBe(1);
    expect(await snapshot(copy.client)).toEqual(before);
  });

  it('keeps an existing copy instead of overwriting it', async () => {
    const path = join(directory, 'hisaab.db');
    const { client } = await populatedVersion1(path);
    const backupPath = join(directory, migrationBackupName(1));
    await expect(writeDatabaseCopy(client, backupPath)).resolves.toBe('created');
    await client.run('DELETE FROM transactions WHERE note LIKE ?', ['[dev-seed]%']);

    await expect(writeDatabaseCopy(client, backupPath)).resolves.toBe('kept');
    await runMigrations(client, MIGRATIONS, () => FIXED_NOW, backupHook(client, path));

    const copy = await openAt(backupPath);
    expect(
      (await copy.client.getFirst<{ n: number }>('SELECT COUNT(*) AS n FROM transactions'))?.n,
    ).toBe(1006);
  });

  it('refuses to migrate a database without a file path, changing nothing', async () => {
    const { client } = await populatedVersion1();

    await expect(
      runMigrations(client, MIGRATIONS, () => FIXED_NOW, backupHook(client, ':memory:')),
    ).rejects.toBeInstanceOf(MigrationBackupError);

    expect(await getSchemaVersion(client)).toBe(1);
  });

  it('names copies by version and builds sibling paths for both separators', () => {
    expect(migrationBackupName(1)).toBe('hisaab-backup-v1.db');
    expect(siblingPath('/data/user/0/app/files/SQLite/hisaab.db', 'x.db')).toBe(
      '/data/user/0/app/files/SQLite/x.db',
    );
    expect(siblingPath('C:\\tmp\\hisaab.db', 'x.db')).toBe('C:\\tmp\\x.db');
    expect(siblingPath(':memory:', 'x.db')).toBeNull();
  });

  it('passes on any other copy failure', async () => {
    const { client } = await populatedVersion1();

    await expect(
      writeDatabaseCopy(client, join(directory, 'missing-folder', 'copy.db')),
    ).rejects.toMatchObject({ code: 'UNKNOWN' });
  });
});

describe('migration 2 triggers', () => {
  let client: DbClient;
  let food: number;

  beforeEach(async () => {
    const db = await openMigratedDb();
    opened.push(db);
    client = db.client;
    food = await categoryId(client, 'food_groceries');
  });

  const insert = (uid: string | null = null) =>
    client.run(
      `INSERT INTO transactions (type, amount_minor, category_id, date, created_at, updated_at, uid)
       VALUES ('expense', 100, ?, '2026-11-12', ?, ?, ?)`,
      [food, FIXED_NOW, FIXED_NOW, uid],
    );
  const revs = (id: number) =>
    client.getFirst<{ uid: string; change_rev: number; synced_rev: number }>(
      'SELECT uid, change_rev, synced_rev FROM transactions WHERE id = ?',
      [id],
    );

  it('fills in a UUID v4 on insert, and keeps a given one', async () => {
    const generated = (await insert()).lastInsertRowId;
    const given = (await insert('11111111-2222-4333-8444-555555555555')).lastInsertRowId;

    expect((await revs(generated))?.uid).toMatch(UUID_V4);
    expect((await revs(given))?.uid).toBe('11111111-2222-4333-8444-555555555555');
  });

  it('rejects changing an id, and rejects a duplicate id', async () => {
    const id = (await insert()).lastInsertRowId;

    await expect(
      client.run("UPDATE transactions SET uid = 'changed' WHERE id = ?", [id]),
    ).rejects.toMatchObject({ code: 'UID_IMMUTABLE' });
    await expect(
      client.run("UPDATE categories SET uid = 'changed' WHERE id = ?", [food]),
    ).rejects.toMatchObject({ code: 'UID_IMMUTABLE' });
    const uid = (await revs(id))?.uid ?? null;
    await expect(insert(uid)).rejects.toMatchObject({ code: 'UNIQUE' });
  });

  it('raises change_rev once per change, but not for synced_rev alone', async () => {
    const id = (await insert()).lastInsertRowId;
    expect(await revs(id)).toMatchObject({ change_rev: 1, synced_rev: 0 });

    await client.run('UPDATE transactions SET amount_minor = 200 WHERE id = ?', [id]);
    await client.run('UPDATE transactions SET note = ?, updated_at = ? WHERE id = ?', [
      'Edited',
      FIXED_NOW,
      id,
    ]);
    expect(await revs(id)).toMatchObject({ change_rev: 3 });

    await client.run('UPDATE transactions SET synced_rev = change_rev WHERE id = ?', [id]);
    expect(await revs(id)).toMatchObject({ change_rev: 3, synced_rev: 3 });
  });

  it('counts category and budget changes too', async () => {
    await client.run("UPDATE categories SET icon = 'pizza-outline' WHERE id = ?", [food]);
    const budget = (
      await client.run(
        `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
         VALUES (NULL, '2026-11', 100000, ?, ?)`,
        [FIXED_NOW, FIXED_NOW],
      )
    ).lastInsertRowId;
    await client.run('UPDATE budgets SET amount_minor = 200000 WHERE id = ?', [budget]);

    await expect(
      client.getFirst('SELECT change_rev FROM categories WHERE id = ?', [food]),
    ).resolves.toEqual({ change_rev: 2 });
    await expect(
      client.getFirst('SELECT change_rev FROM budgets WHERE id = ?', [budget]),
    ).resolves.toEqual({ change_rev: 2 });
  });

  it('keeps the migration-1 triggers working', async () => {
    const salary = await categoryId(client, 'salary');

    await expect(
      client.run(
        `INSERT INTO transactions (type, amount_minor, category_id, date, created_at, updated_at)
         VALUES ('expense', 100, ?, '2026-11-12', ?, ?)`,
        [salary, FIXED_NOW, FIXED_NOW],
      ),
    ).rejects.toMatchObject({ code: 'CATEGORY_TYPE_MISMATCH' });
    await expect(client.run('DELETE FROM categories WHERE id = ?', [food])).rejects.toMatchObject({
      code: 'DEFAULT_CATEGORY_NOT_DELETABLE',
    });
  });
});
