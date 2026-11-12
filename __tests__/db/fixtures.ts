import type { DbClient } from '@/db/client';
import { runMigrations } from '@/db/migrate';
import { MIGRATIONS } from '@/db/migrations';

import { openNodeDb, type NodeDb } from './nodeClient';

/** A fixed clock, so seeded timestamps can be checked exactly. */
export const FIXED_NOW = '2026-11-12T09:00:00.000Z';

/** Opens a database (in memory by default) and runs every migration, as the app does on start. */
export async function openMigratedDb(path?: string): Promise<NodeDb> {
  const db = await openNodeDb(path);
  await runMigrations(db.client, MIGRATIONS, () => FIXED_NOW);
  return db;
}

/** The id of a seeded default category. */
export async function categoryId(client: DbClient, defaultKey: string): Promise<number> {
  const row = await client.getFirst<{ id: number }>(
    'SELECT id FROM categories WHERE default_key = ?',
    [defaultKey],
  );
  if (!row) throw new Error(`No default category "${defaultKey}"`);
  return row.id;
}

/** Adds a custom (non-default) category and returns its id. */
export async function addCustomCategory(
  client: DbClient,
  name: string,
  type: 'income' | 'expense' = 'expense',
): Promise<number> {
  const result = await client.run(
    `INSERT INTO categories (name, type, icon, color, created_at, updated_at)
     VALUES (?, ?, 'barbell-outline', 'cat.teal', ?, ?)`,
    [name, type, FIXED_NOW, FIXED_NOW],
  );
  return result.lastInsertRowId;
}

/** Inserts a transaction with defaults that pass every constraint; override what a test needs. */
export function insertTransaction(
  client: DbClient,
  values: {
    type?: string;
    amountMinor?: number;
    categoryId: number;
    date?: string;
    note?: string | null;
  },
) {
  return client.run(
    `INSERT INTO transactions (type, amount_minor, category_id, date, note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      values.type ?? 'expense',
      values.amountMinor ?? 125050,
      values.categoryId,
      values.date ?? '2026-11-12',
      values.note ?? null,
      FIXED_NOW,
      FIXED_NOW,
    ],
  );
}

/** Inserts a budget record (category `null` = overall budget; amount `null` = removal marker). */
export function insertBudget(
  client: DbClient,
  categoryIdValue: number | null,
  month: string,
  amountMinor: number | null = 1000000,
) {
  return client.run(
    `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
    [categoryIdValue, month, amountMinor, FIXED_NOW, FIXED_NOW],
  );
}
