import type { Migration } from '../migrate';

/**
 * Migration 3 — cloud sync (D-113, DATABASE_DESIGN.md §8.5). Like migration 2 it only adds
 * columns, a table and triggers: no table is rebuilt and every existing value is kept. Never edit
 * after release; changes are new migrations (§9). `schema.test.ts` checks this SQL still matches
 * the documented SQL.
 *
 * - `cloud_version`: the version of the row's cloud document this phone last saw (0 = none). An
 *   upload writes `cloud_version + 1`; the security rules accept only the next version, so two
 *   phones can never overwrite each other unnoticed.
 * - `sync_state`: per-phone sync bookkeeping (the account the data belongs to, download cursors,
 *   the last sync time) — kept apart from `settings`, which stays theme and onboarding only.
 * - The archived-category triggers skip rows written by the sync (`synced_rev` set by the sync,
 *   never by the app), so a transaction from another phone in a since-archived category can be
 *   saved. Every other trigger still applies to downloaded rows.
 */
export const SCHEMA_V3_SQL = `
ALTER TABLE categories   ADD COLUMN cloud_version INTEGER NOT NULL DEFAULT 0 CHECK (cloud_version >= 0);
ALTER TABLE transactions ADD COLUMN cloud_version INTEGER NOT NULL DEFAULT 0 CHECK (cloud_version >= 0);
ALTER TABLE budgets      ADD COLUMN cloud_version INTEGER NOT NULL DEFAULT 0 CHECK (cloud_version >= 0);

CREATE TABLE sync_state (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
) STRICT;

DROP TRIGGER trg_transactions_archived_category_insert;
CREATE TRIGGER trg_transactions_archived_category_insert
BEFORE INSERT ON transactions
WHEN NEW.synced_rev = 0
 AND (SELECT is_archived FROM categories WHERE id = NEW.category_id) = 1
BEGIN SELECT RAISE(ABORT, 'CATEGORY_ARCHIVED'); END;

DROP TRIGGER trg_transactions_archived_category_update;
CREATE TRIGGER trg_transactions_archived_category_update
BEFORE UPDATE OF category_id ON transactions
WHEN NEW.category_id IS NOT OLD.category_id
 AND NEW.synced_rev IS OLD.synced_rev
 AND (SELECT is_archived FROM categories WHERE id = NEW.category_id) = 1
BEGIN SELECT RAISE(ABORT, 'CATEGORY_ARCHIVED'); END;
`;

export const migration003: Migration = {
  version: 3,
  up: async (tx) => {
    await tx.exec(SCHEMA_V3_SQL);
  },
};
