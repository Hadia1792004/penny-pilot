import type { Migration } from '../migrate';
import { DEFAULT_CATEGORY_SEED, DEFAULT_SETTINGS } from '../seed';

/**
 * Migration 1 — the schema in DATABASE_DESIGN.md §8 (with D-53) and the default data. Never edit
 * after release; changes are new migrations (§9). `schema.test.ts` checks this SQL still matches
 * the documented SQL.
 */
export const SCHEMA_V1_SQL = `
-- Tables ---------------------------------------------------------------

CREATE TABLE categories (
  id           INTEGER PRIMARY KEY,
  name         TEXT    NOT NULL CHECK (length(name) BETWEEN 1 AND 30 AND name = trim(name)),
  type         TEXT    NOT NULL CHECK (type IN ('income', 'expense')),
  icon         TEXT    NOT NULL,
  color        TEXT    NOT NULL,
  is_default   INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
  default_key  TEXT    UNIQUE,
  is_archived  INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT    NOT NULL,
  updated_at   TEXT    NOT NULL,
  CHECK ((is_default = 1) = (default_key IS NOT NULL))
) STRICT;

CREATE TABLE transactions (
  id            INTEGER PRIMARY KEY,
  type          TEXT    NOT NULL CHECK (type IN ('income', 'expense')),
  amount_minor  INTEGER NOT NULL CHECK (amount_minor BETWEEN 1 AND 9999999999),
  category_id   INTEGER NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
  date          TEXT    NOT NULL CHECK (date(date) IS date AND date >= '2000-01-01'),
  note          TEXT    CHECK (note IS NULL OR (length(note) BETWEEN 1 AND 200 AND note = trim(note))),
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL
) STRICT;

CREATE TABLE budgets (
  id               INTEGER PRIMARY KEY,
  category_id      INTEGER REFERENCES categories (id) ON DELETE RESTRICT,
  effective_month  TEXT    NOT NULL CHECK (date(effective_month || '-01') IS (effective_month || '-01')),
  amount_minor     INTEGER CHECK (amount_minor IS NULL OR amount_minor BETWEEN 1 AND 9999999999),
  created_at       TEXT    NOT NULL,
  updated_at       TEXT    NOT NULL
) STRICT;

CREATE TABLE settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TEXT NOT NULL
) STRICT;

-- Indexes --------------------------------------------------------------

CREATE UNIQUE INDEX ux_categories_type_name ON categories (type, name COLLATE NOCASE);

CREATE INDEX ix_transactions_date          ON transactions (date);
CREATE INDEX ix_transactions_category_date ON transactions (category_id, date);
CREATE INDEX ix_transactions_type_date     ON transactions (type, date);

CREATE UNIQUE INDEX ux_budgets_category_month ON budgets (category_id, effective_month)
  WHERE category_id IS NOT NULL;
CREATE UNIQUE INDEX ux_budgets_overall_month  ON budgets (effective_month)
  WHERE category_id IS NULL;

-- Integrity triggers ---------------------------------------------------

CREATE TRIGGER trg_transactions_type_match_insert
BEFORE INSERT ON transactions
WHEN NEW.type IS NOT (SELECT type FROM categories WHERE id = NEW.category_id)
BEGIN SELECT RAISE(ABORT, 'CATEGORY_TYPE_MISMATCH'); END;

CREATE TRIGGER trg_transactions_type_match_update
BEFORE UPDATE OF type, category_id ON transactions
WHEN NEW.type IS NOT (SELECT type FROM categories WHERE id = NEW.category_id)
BEGIN SELECT RAISE(ABORT, 'CATEGORY_TYPE_MISMATCH'); END;

CREATE TRIGGER trg_transactions_archived_category_insert
BEFORE INSERT ON transactions
WHEN (SELECT is_archived FROM categories WHERE id = NEW.category_id) = 1
BEGIN SELECT RAISE(ABORT, 'CATEGORY_ARCHIVED'); END;

CREATE TRIGGER trg_transactions_archived_category_update
BEFORE UPDATE OF category_id ON transactions
WHEN NEW.category_id IS NOT OLD.category_id
 AND (SELECT is_archived FROM categories WHERE id = NEW.category_id) = 1
BEGIN SELECT RAISE(ABORT, 'CATEGORY_ARCHIVED'); END;

CREATE TRIGGER trg_categories_type_immutable
BEFORE UPDATE OF type ON categories
WHEN NEW.type IS NOT OLD.type
BEGIN SELECT RAISE(ABORT, 'CATEGORY_TYPE_IMMUTABLE'); END;

CREATE TRIGGER trg_categories_default_not_deletable
BEFORE DELETE ON categories
WHEN OLD.is_default = 1
BEGIN SELECT RAISE(ABORT, 'DEFAULT_CATEGORY_NOT_DELETABLE'); END;

CREATE TRIGGER trg_budgets_expense_category_insert
BEFORE INSERT ON budgets
WHEN NEW.category_id IS NOT NULL
 AND (SELECT type FROM categories WHERE id = NEW.category_id) IS NOT 'expense'
BEGIN SELECT RAISE(ABORT, 'BUDGET_CATEGORY_NOT_EXPENSE'); END;

CREATE TRIGGER trg_budgets_expense_category_update
BEFORE UPDATE OF category_id ON budgets
WHEN NEW.category_id IS NOT NULL
 AND (SELECT type FROM categories WHERE id = NEW.category_id) IS NOT 'expense'
BEGIN SELECT RAISE(ABORT, 'BUDGET_CATEGORY_NOT_EXPENSE'); END;
`;

export const migration001: Migration = {
  version: 1,
  up: async (tx, now) => {
    await tx.exec(SCHEMA_V1_SQL);
    for (const category of DEFAULT_CATEGORY_SEED) {
      await tx.run(
        `INSERT INTO categories
           (name, type, icon, color, is_default, default_key, is_archived, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, ?, 0, ?, ?, ?)`,
        [
          category.name,
          category.type,
          category.icon,
          category.color,
          category.defaultKey,
          category.sortOrder,
          now,
          now,
        ],
      );
    }
    for (const setting of DEFAULT_SETTINGS) {
      await tx.run('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)', [
        setting.key,
        setting.value,
        now,
      ]);
    }
  },
};
