import type { Migration } from '../migrate';

/**
 * Migration 2 — sync groundwork (DATABASE_DESIGN.md §8.3, D-101). Adds a global id, a deletion
 * marker and change counters to `categories`, `transactions` and `budgets`, without rebuilding a
 * table: every existing column and row stays as it was. Never edit after release; changes are new
 * migrations (§9). `schema.test.ts` checks this SQL still matches the documented SQL.
 */

/** A random UUID v4 in lower-case text, made by SQLite (version nibble 4, variant 8–b). */
export const UUID_V4_SQL = `(lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
  substr(lower(hex(randomblob(2))), 2) || '-' ||
  substr('89ab', 1 + (abs(random()) % 4), 1) || substr(lower(hex(randomblob(2))), 2) || '-' ||
  lower(hex(randomblob(6))))`;

/**
 * Fixed ids of the 13 defaults, the same on every phone, so the defaults match up across devices
 * without a merge rule (D-101). Frozen with this migration; keyed by `default_key` (D-56).
 */
export const DEFAULT_CATEGORY_UIDS: Readonly<Record<string, string>> = {
  food_groceries: '626409fb-058c-4d1c-88c9-b81f33ec21e2',
  transportation: 'f5899aca-19df-40df-ae33-575e80fdda7d',
  shopping: 'c6e52278-ca49-4dd9-b9d6-9915d2ca6f72',
  education: '4b7f7120-a260-4f7d-82fd-85bf8b6025b6',
  bills_utilities: '061bd655-d935-471f-b9cd-c96a278797c0',
  healthcare: '6f6d29e3-61d8-419e-9046-7b5ed7206aff',
  entertainment: 'bccf2997-c2c7-4866-8183-0e6266bb3671',
  personal_care: '75300425-f27b-4a0c-ab89-1de03733f50b',
  other_expense: 'a0dccba3-f0e6-48c9-845d-5a184ae1a140',
  salary: '524286f3-eba8-4081-acfd-503443e85add',
  freelancing: '690ec61c-9810-4638-a0e0-8e1fdb01fce8',
  allowance: '7c6aa2c5-e7a2-42a2-9249-4d9c42d4be8e',
  other_income: '1f5fdf62-452f-4386-be17-f130d55e4e6c',
};

/** Step 1: the new columns. Existing rows get NULL, NULL, 1 and 0. */
export const SCHEMA_V2_COLUMNS_SQL = `
ALTER TABLE categories ADD COLUMN uid TEXT;
ALTER TABLE categories ADD COLUMN deleted_at TEXT
  CHECK (deleted_at IS NULL OR datetime(deleted_at) IS NOT NULL);
ALTER TABLE categories ADD COLUMN change_rev INTEGER NOT NULL DEFAULT 1 CHECK (change_rev >= 1);
ALTER TABLE categories ADD COLUMN synced_rev INTEGER NOT NULL DEFAULT 0 CHECK (synced_rev >= 0);

ALTER TABLE transactions ADD COLUMN uid TEXT;
ALTER TABLE transactions ADD COLUMN deleted_at TEXT
  CHECK (deleted_at IS NULL OR datetime(deleted_at) IS NOT NULL);
ALTER TABLE transactions ADD COLUMN change_rev INTEGER NOT NULL DEFAULT 1 CHECK (change_rev >= 1);
ALTER TABLE transactions ADD COLUMN synced_rev INTEGER NOT NULL DEFAULT 0 CHECK (synced_rev >= 0);

ALTER TABLE budgets ADD COLUMN uid TEXT;
ALTER TABLE budgets ADD COLUMN deleted_at TEXT
  CHECK (deleted_at IS NULL OR datetime(deleted_at) IS NOT NULL);
ALTER TABLE budgets ADD COLUMN change_rev INTEGER NOT NULL DEFAULT 1 CHECK (change_rev >= 1);
ALTER TABLE budgets ADD COLUMN synced_rev INTEGER NOT NULL DEFAULT 0 CHECK (synced_rev >= 0);
`;

/**
 * Step 3 (after the defaults got their fixed ids): a random id for every other row, then the
 * indexes and triggers. The triggers come last, so the backfill counts as no change.
 */
export const SCHEMA_V2_SQL = `
-- Ids for existing rows ------------------------------------------------

UPDATE categories   SET uid = ${UUID_V4_SQL} WHERE uid IS NULL;
UPDATE transactions SET uid = ${UUID_V4_SQL} WHERE uid IS NULL;
UPDATE budgets      SET uid = ${UUID_V4_SQL} WHERE uid IS NULL;

-- Indexes --------------------------------------------------------------

CREATE UNIQUE INDEX ux_categories_uid   ON categories (uid);
CREATE UNIQUE INDEX ux_transactions_uid ON transactions (uid);
CREATE UNIQUE INDEX ux_budgets_uid      ON budgets (uid);

CREATE INDEX ix_categories_unsynced   ON categories (id)   WHERE change_rev > synced_rev;
CREATE INDEX ix_transactions_unsynced ON transactions (id) WHERE change_rev > synced_rev;
CREATE INDEX ix_budgets_unsynced      ON budgets (id)      WHERE change_rev > synced_rev;

-- A deleted category's name can be used again.
DROP INDEX ux_categories_type_name;
CREATE UNIQUE INDEX ux_categories_type_name ON categories (type, name COLLATE NOCASE)
  WHERE deleted_at IS NULL;

-- Ids: filled in on insert, never changed ------------------------------

CREATE TRIGGER trg_categories_uid_insert
AFTER INSERT ON categories WHEN NEW.uid IS NULL
BEGIN UPDATE categories SET uid = ${UUID_V4_SQL} WHERE id = NEW.id; END;

CREATE TRIGGER trg_transactions_uid_insert
AFTER INSERT ON transactions WHEN NEW.uid IS NULL
BEGIN UPDATE transactions SET uid = ${UUID_V4_SQL} WHERE id = NEW.id; END;

CREATE TRIGGER trg_budgets_uid_insert
AFTER INSERT ON budgets WHEN NEW.uid IS NULL
BEGIN UPDATE budgets SET uid = ${UUID_V4_SQL} WHERE id = NEW.id; END;

CREATE TRIGGER trg_categories_uid_immutable
BEFORE UPDATE OF uid ON categories
WHEN OLD.uid IS NOT NULL AND NEW.uid IS NOT OLD.uid
BEGIN SELECT RAISE(ABORT, 'UID_IMMUTABLE'); END;

CREATE TRIGGER trg_transactions_uid_immutable
BEFORE UPDATE OF uid ON transactions
WHEN OLD.uid IS NOT NULL AND NEW.uid IS NOT OLD.uid
BEGIN SELECT RAISE(ABORT, 'UID_IMMUTABLE'); END;

CREATE TRIGGER trg_budgets_uid_immutable
BEFORE UPDATE OF uid ON budgets
WHEN OLD.uid IS NOT NULL AND NEW.uid IS NOT OLD.uid
BEGIN SELECT RAISE(ABORT, 'UID_IMMUTABLE'); END;

-- Default categories cannot be marked deleted either -------------------

CREATE TRIGGER trg_categories_default_not_deletable_marker
BEFORE UPDATE OF deleted_at ON categories
WHEN OLD.is_default = 1 AND NEW.deleted_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'DEFAULT_CATEGORY_NOT_DELETABLE'); END;

-- Every local change raises change_rev ---------------------------------

CREATE TRIGGER trg_categories_change_rev
AFTER UPDATE OF name, type, icon, color, is_default, default_key, is_archived, sort_order,
  created_at, updated_at, deleted_at ON categories
WHEN NEW.change_rev = OLD.change_rev
BEGIN UPDATE categories SET change_rev = OLD.change_rev + 1 WHERE id = NEW.id; END;

CREATE TRIGGER trg_transactions_change_rev
AFTER UPDATE OF type, amount_minor, category_id, date, note, created_at, updated_at,
  deleted_at ON transactions
WHEN NEW.change_rev = OLD.change_rev
BEGIN UPDATE transactions SET change_rev = OLD.change_rev + 1 WHERE id = NEW.id; END;

CREATE TRIGGER trg_budgets_change_rev
AFTER UPDATE OF category_id, effective_month, amount_minor, created_at, updated_at,
  deleted_at ON budgets
WHEN NEW.change_rev = OLD.change_rev
BEGIN UPDATE budgets SET change_rev = OLD.change_rev + 1 WHERE id = NEW.id; END;
`;

export const migration002: Migration = {
  version: 2,
  up: async (tx) => {
    await tx.exec(SCHEMA_V2_COLUMNS_SQL);
    for (const [defaultKey, uid] of Object.entries(DEFAULT_CATEGORY_UIDS)) {
      await tx.run('UPDATE categories SET uid = ? WHERE default_key = ?', [uid, defaultKey]);
    }
    await tx.exec(SCHEMA_V2_SQL);
  },
};
