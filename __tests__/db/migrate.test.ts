import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { DbClient } from '@/db/client';
import { getSchemaVersion, runMigrations, SchemaVersionError, type Migration } from '@/db/migrate';
import { MIGRATIONS } from '@/db/migrations';
import { DEFAULT_CATEGORY_SEED } from '@/db/seed';

import { categoryId, FIXED_NOW, insertTransaction, openMigratedDb } from './fixtures';
import { openNodeDb, type NodeDb } from './nodeClient';

/** Migration runner — TESTING_STRATEGY.md §4.3 (DBT-MIG-04 applies from migration 2 onward). */

async function schemaNames(client: DbClient, type: 'table' | 'index' | 'trigger') {
  const rows = await client.getAll<{ name: string }>(
    `SELECT name FROM sqlite_schema WHERE type = ? AND name NOT LIKE 'sqlite_%' ORDER BY name`,
    [type],
  );
  return rows.map((row) => row.name);
}

async function count(client: DbClient, table: string): Promise<number> {
  const row = await client.getFirst<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`);
  return row?.n ?? -1;
}

describe('runMigrations', () => {
  let db: NodeDb;

  afterEach(() => {
    db.close();
  });

  it('DBT-MIG-01: empty database → latest version with every table, index and trigger', async () => {
    db = await openNodeDb();
    expect(await getSchemaVersion(db.client)).toBe(0);

    await expect(runMigrations(db.client, MIGRATIONS, () => FIXED_NOW)).resolves.toBe(1);

    expect(await getSchemaVersion(db.client)).toBe(1);
    expect(await schemaNames(db.client, 'table')).toEqual([
      'budgets',
      'categories',
      'settings',
      'transactions',
    ]);
    expect(await schemaNames(db.client, 'index')).toEqual([
      'ix_transactions_category_date',
      'ix_transactions_date',
      'ix_transactions_type_date',
      'ux_budgets_category_month',
      'ux_budgets_overall_month',
      'ux_categories_type_name',
    ]);
    expect(await schemaNames(db.client, 'trigger')).toEqual([
      'trg_budgets_expense_category_insert',
      'trg_budgets_expense_category_update',
      'trg_categories_default_not_deletable',
      'trg_categories_type_immutable',
      'trg_transactions_archived_category_insert',
      'trg_transactions_archived_category_update',
      'trg_transactions_type_match_insert',
      'trg_transactions_type_match_update',
    ]);
  });

  it('DBT-MIG-02: seeds 13 default categories and 2 settings exactly once', async () => {
    db = await openMigratedDb();

    const categories = await db.client.getAll(
      `SELECT default_key AS defaultKey, name, type, icon, color, sort_order AS sortOrder,
              is_default, is_archived, created_at, updated_at
       FROM categories ORDER BY sort_order`,
    );
    expect(categories).toEqual(
      DEFAULT_CATEGORY_SEED.map((seed) => ({
        ...seed,
        is_default: 1,
        is_archived: 0,
        created_at: FIXED_NOW,
        updated_at: FIXED_NOW,
      })),
    );
    expect(
      await db.client.getAll('SELECT key, value, updated_at FROM settings ORDER BY key'),
    ).toEqual([
      { key: 'onboarding_complete', value: '0', updated_at: FIXED_NOW },
      { key: 'theme', value: 'system', updated_at: FIXED_NOW },
    ]);

    // Running again (every app start) changes nothing.
    await expect(runMigrations(db.client, MIGRATIONS, () => 'later')).resolves.toBe(1);
    expect(await count(db.client, 'categories')).toBe(13);
    expect(await count(db.client, 'settings')).toBe(2);
  });

  it('DBT-MIG-03: a failing migration rolls back completely and keeps the version', async () => {
    db = await openNodeDb();
    const failing: Migration = {
      version: 2,
      up: async (tx) => {
        await tx.exec('CREATE TABLE half_done (id INTEGER PRIMARY KEY) STRICT');
        await tx.run('INSERT INTO categories (name) VALUES (?)', ['missing columns']);
      },
    };

    await expect(runMigrations(db.client, [...MIGRATIONS, failing])).rejects.toMatchObject({
      code: 'NOT_NULL',
    });

    expect(await getSchemaVersion(db.client)).toBe(1);
    expect(await schemaNames(db.client, 'table')).not.toContain('half_done');
  });

  it('DBT-MIG-03: a failing first migration leaves an empty database at version 0', async () => {
    db = await openNodeDb();
    const failing: Migration = {
      version: 1,
      up: async (tx) => {
        await tx.exec('CREATE TABLE half_done (id INTEGER PRIMARY KEY) STRICT');
        throw new Error('stopped halfway');
      },
    };

    await expect(runMigrations(db.client, [failing])).rejects.toThrow('stopped halfway');

    expect(await getSchemaVersion(db.client)).toBe(0);
    expect(await schemaNames(db.client, 'table')).toEqual([]);
  });

  it('DBT-MIG-05: foreign keys are enabled on the opened connection', async () => {
    db = await openMigratedDb();

    await expect(db.client.getFirst('PRAGMA foreign_keys')).resolves.toEqual({ foreign_keys: 1 });
  });

  it('DBT-MIG-06: integrity and foreign-key checks pass after migrating', async () => {
    db = await openMigratedDb();

    await expect(db.client.getAll('PRAGMA integrity_check')).resolves.toEqual([
      { integrity_check: 'ok' },
    ]);
    await expect(db.client.getAll('PRAGMA foreign_key_check')).resolves.toEqual([]);
  });

  it('refuses a database written by a newer app version', async () => {
    db = await openMigratedDb();
    await db.client.exec('PRAGMA user_version = 5');

    const error = await runMigrations(db.client, MIGRATIONS).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(SchemaVersionError);
    expect(error).toMatchObject({ found: 5, supported: 1 });
  });

  it('rejects a migration list that is not numbered 1, 2, 3 …', async () => {
    db = await openNodeDb();
    const skipped: Migration = { version: 3, up: async () => {} };

    await expect(runMigrations(db.client, [...MIGRATIONS, skipped])).rejects.toThrow(
      'Migration at position 2 has version 3.',
    );
    expect(await getSchemaVersion(db.client)).toBe(0);
  });

  it('keeps data in a file database after closing and reopening (TC-PER-07 basis)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'hisaab-'));
    const path = join(dir, 'hisaab.db');
    try {
      const first = await openMigratedDb(path);
      await insertTransaction(first.client, {
        categoryId: await categoryId(first.client, 'food_groceries'),
        note: 'Lunch',
      });
      first.close();

      db = await openNodeDb(path);
      await expect(runMigrations(db.client, MIGRATIONS)).resolves.toBe(1);
      await expect(
        db.client.getAll('SELECT amount_minor, date, note FROM transactions'),
      ).resolves.toEqual([{ amount_minor: 125050, date: '2026-11-12', note: 'Lunch' }]);
      expect(await count(db.client, 'categories')).toBe(13);
    } finally {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
