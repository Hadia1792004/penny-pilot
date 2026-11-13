import { DatabaseSync } from 'node:sqlite';

/**
 * Phase 3 task 1 (TECH_STACK_AND_LIBRARIES.md §4.2): `node:sqlite` loads in the Jest `db` project
 * and its SQLite supports what migration 1 needs (DATABASE_DESIGN.md §8).
 */

const MIN_SQLITE = [3, 37, 0];

/** True when `version` ("3.53.1") is at least `minimum`. */
function isAtLeast(version: string, minimum: number[]): boolean {
  const parts = version.split('.').map(Number);
  for (let i = 0; i < minimum.length; i += 1) {
    const part = parts[i] ?? 0;
    const min = minimum[i] ?? 0;
    if (part !== min) return part > min;
  }
  return true;
}

describe('node:sqlite in the db test project', () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = new DatabaseSync(':memory:');
  });

  afterEach(() => {
    db.close();
  });

  it('reports SQLite 3.37 or newer (STRICT tables)', () => {
    const row = db.prepare('SELECT sqlite_version() AS version').get();
    const version = String(row?.version);

    expect(isAtLeast(version, MIN_SQLITE)).toBe(true);
  });

  it('enforces STRICT column types', () => {
    db.exec('CREATE TABLE t (amount INTEGER NOT NULL) STRICT');

    expect(() => db.prepare('INSERT INTO t (amount) VALUES (?)').run('12.5')).toThrow();
    expect(() => db.prepare('INSERT INTO t (amount) VALUES (?)').run(1250)).not.toThrow();
  });

  it('enforces a partial unique index only on matching rows', () => {
    db.exec(`
      CREATE TABLE b (category_id INTEGER, month TEXT NOT NULL) STRICT;
      CREATE UNIQUE INDEX one_overall ON b (month) WHERE category_id IS NULL;
    `);
    const insert = db.prepare('INSERT INTO b (category_id, month) VALUES (?, ?)');
    insert.run(null, '2026-11');

    expect(() => insert.run(null, '2026-11')).toThrow(/UNIQUE/);
    expect(() => insert.run(1, '2026-11')).not.toThrow();
    expect(() => insert.run(1, '2026-11')).not.toThrow();
  });

  it('runs a trigger that raises a custom error code', () => {
    db.exec(`
      CREATE TABLE c (type TEXT NOT NULL) STRICT;
      CREATE TRIGGER no_type_change BEFORE UPDATE OF type ON c
      BEGIN SELECT RAISE(ABORT, 'CATEGORY_TYPE_IMMUTABLE'); END;
    `);
    db.exec("INSERT INTO c (type) VALUES ('expense')");

    expect(() => db.exec("UPDATE c SET type = 'income'")).toThrow(/CATEGORY_TYPE_IMMUTABLE/);
  });

  it('enforces foreign keys once enabled (DBT-MIG-05)', () => {
    db.exec('PRAGMA foreign_keys = ON');
    db.exec(`
      CREATE TABLE p (id INTEGER PRIMARY KEY) STRICT;
      CREATE TABLE k (p_id INTEGER NOT NULL REFERENCES p (id) ON DELETE RESTRICT) STRICT;
      INSERT INTO p (id) VALUES (1);
      INSERT INTO k (p_id) VALUES (1);
    `);

    expect(db.prepare('PRAGMA foreign_keys').get()).toEqual({ foreign_keys: 1 });
    expect(() => db.exec('DELETE FROM p WHERE id = 1')).toThrow(/FOREIGN KEY/);
  });
});
