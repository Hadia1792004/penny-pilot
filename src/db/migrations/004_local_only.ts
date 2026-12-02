import type { Migration } from '../migrate';

/**
 * Migration 4 — held records for profile isolation (D-122, DATABASE_DESIGN.md §8.6). Like
 * migrations 2 and 3 it only adds columns and triggers: no table is rebuilt and no existing value
 * changes except the one-off `local_only` backfill. Never edit after release; changes are new
 * migrations (§9). `schema.test.ts` checks this SQL still matches the documented SQL.
 *
 * - `local_only = 1` holds a row on this phone: the sync never uploads it and never overwrites it
 *   with a download. Only this migration sets it, on rows still waiting to upload in a database
 *   that already belongs to an account (`sync_state.account_uid`): their owner (that account, or
 *   someone using the phone without an account) cannot be told apart, so they never leave the
 *   phone. A database without an owner, and a new one, hold nothing.
 * - Nothing may clear the flag (`LOCAL_ONLY_KEPT`), so no later code can release held rows.
 * - The change-counting triggers list their columns (§8.3) and `local_only` is not among them, so
 *   the backfill leaves `change_rev` and every other column as it was.
 */
export const SCHEMA_V4_SQL = `
ALTER TABLE categories   ADD COLUMN local_only INTEGER NOT NULL DEFAULT 0 CHECK (local_only IN (0, 1));
ALTER TABLE transactions ADD COLUMN local_only INTEGER NOT NULL DEFAULT 0 CHECK (local_only IN (0, 1));
ALTER TABLE budgets      ADD COLUMN local_only INTEGER NOT NULL DEFAULT 0 CHECK (local_only IN (0, 1));

UPDATE categories   SET local_only = 1
WHERE change_rev > synced_rev AND EXISTS (SELECT 1 FROM sync_state WHERE key = 'account_uid');
UPDATE transactions SET local_only = 1
WHERE change_rev > synced_rev AND EXISTS (SELECT 1 FROM sync_state WHERE key = 'account_uid');
UPDATE budgets      SET local_only = 1
WHERE change_rev > synced_rev AND EXISTS (SELECT 1 FROM sync_state WHERE key = 'account_uid');

CREATE TRIGGER trg_categories_local_only_kept
BEFORE UPDATE OF local_only ON categories
WHEN OLD.local_only = 1 AND NEW.local_only IS NOT 1
BEGIN SELECT RAISE(ABORT, 'LOCAL_ONLY_KEPT'); END;

CREATE TRIGGER trg_transactions_local_only_kept
BEFORE UPDATE OF local_only ON transactions
WHEN OLD.local_only = 1 AND NEW.local_only IS NOT 1
BEGIN SELECT RAISE(ABORT, 'LOCAL_ONLY_KEPT'); END;

CREATE TRIGGER trg_budgets_local_only_kept
BEFORE UPDATE OF local_only ON budgets
WHEN OLD.local_only = 1 AND NEW.local_only IS NOT 1
BEGIN SELECT RAISE(ABORT, 'LOCAL_ONLY_KEPT'); END;
`;

export const migration004: Migration = {
  version: 4,
  up: async (tx) => {
    await tx.exec(SCHEMA_V4_SQL);
  },
};
