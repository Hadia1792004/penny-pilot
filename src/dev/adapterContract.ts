import { DbError, type DbClient, type DbErrorCode, type SqlParams } from '@/db/client';

/**
 * Adapter contract (APP_ARCHITECTURE.md §4.2, D-55): the same cases run against `node:sqlite` in
 * Jest and against expo-sqlite on the phone (Diagnostics, Phase 3 task 12). They use no test
 * framework; a failed expectation throws `ContractFailure` with a readable message.
 *
 * Each case creates its own tables, so cases can share one database in any order.
 */

export type ContractCase = {
  id: string;
  name: string;
  run: (client: DbClient) => Promise<void>;
};

export class ContractFailure extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContractFailure';
  }
}

/** Throws `ContractFailure` with `message` unless `condition` holds. */
export function check(condition: boolean, message: string): void {
  if (!condition) throw new ContractFailure(message);
}

/** Fails unless both values have the same JSON form. */
export function same(actual: unknown, expected: unknown, what: string): void {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  check(a === e, `${what}: expected ${e}, got ${a}`);
}

function describeError(error: unknown): string {
  if (error instanceof DbError) return `DbError ${error.code}`;
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

/** Awaits `promise` and returns what it rejected with; fails if it resolved. */
async function rejection(promise: Promise<unknown>, what: string): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new ContractFailure(`${what}: expected an error, but it succeeded`);
}

/** Fails unless `promise` rejects with a `DbError` of `code`. */
export async function rejectsWithCode(
  promise: Promise<unknown>,
  code: DbErrorCode,
  what: string,
): Promise<void> {
  const error = await rejection(promise, what);
  check(
    error instanceof DbError && error.code === code,
    `${what}: expected DbError ${code}, got ${describeError(error)}`,
  );
}

/** A promise that the test resolves later. */
function gate(): { opened: Promise<void>; open: () => void } {
  let open = () => {};
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open };
}

/** Simulates a JavaScript caller that bypasses the `SqlValue` type. */
function untyped(values: unknown[]): SqlParams {
  return values as SqlParams;
}

async function table(client: DbClient, name: string, columns: string): Promise<void> {
  await client.exec(`DROP TABLE IF EXISTS ${name}; CREATE TABLE ${name} (${columns}) STRICT;`);
}

async function count(client: DbClient, name: string): Promise<number> {
  const row = await client.getFirst<{ n: number }>(`SELECT COUNT(*) AS n FROM ${name}`);
  return row?.n ?? -1;
}

export const ADAPTER_CONTRACT: readonly ContractCase[] = [
  {
    id: 'AC-01',
    name: 'Binds number, string and null as INTEGER, TEXT and NULL',
    run: async (client) => {
      await table(client, 'ac01', 'i INTEGER, t TEXT, n INTEGER');
      await client.run('INSERT INTO ac01 (i, t, n) VALUES (?, ?, ?)', [125050, 'Lunch', null]);
      const row = await client.getFirst(
        'SELECT i, typeof(i) AS ti, t, typeof(t) AS tt, n, typeof(n) AS tn FROM ac01',
      );
      same(
        row,
        { i: 125050, ti: 'integer', t: 'Lunch', tt: 'text', n: null, tn: 'null' },
        'bound values',
      );
    },
  },
  {
    id: 'AC-02',
    name: 'getFirst returns null and getAll returns [] when there are no rows',
    run: async (client) => {
      await table(client, 'ac02', 'i INTEGER');
      same(await client.getFirst('SELECT i FROM ac02'), null, 'getFirst');
      same(await client.getAll('SELECT i FROM ac02'), [], 'getAll');
    },
  },
  {
    id: 'AC-03',
    name: 'Rows are plain objects keyed by column name; NULL becomes null',
    run: async (client) => {
      await table(client, 'ac03', 'id INTEGER PRIMARY KEY, note TEXT');
      await client.run('INSERT INTO ac03 (id, note) VALUES (?, ?), (?, ?)', [1, 'a', 2, null]);
      const rows = await client.getAll<Record<string, unknown>>(
        'SELECT id, note FROM ac03 ORDER BY id',
      );
      same(
        rows,
        [
          { id: 1, note: 'a' },
          { id: 2, note: null },
        ],
        'rows',
      );
      const first = rows[0];
      check(
        first !== undefined && Object.getPrototypeOf(first) === Object.prototype,
        'rows are plain objects',
      );
    },
  },
  {
    id: 'AC-04',
    name: 'run returns changes and lastInsertRowId as numbers',
    run: async (client) => {
      await table(client, 'ac04', 'id INTEGER PRIMARY KEY, n INTEGER');
      same(
        await client.run('INSERT INTO ac04 (n) VALUES (?)', [1]),
        { changes: 1, lastInsertRowId: 1 },
        'first insert',
      );
      same(
        (await client.run('INSERT INTO ac04 (n) VALUES (?)', [1])).lastInsertRowId,
        2,
        'second insert id',
      );
      same((await client.run('UPDATE ac04 SET n = ?', [2])).changes, 2, 'update changes');
    },
  },
  {
    id: 'AC-05',
    name: 'Large integers round-trip exactly',
    run: async (client) => {
      await table(client, 'ac05', 'n INTEGER NOT NULL');
      const values = [9_999_999_999, Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER];
      for (const n of values) await client.run('INSERT INTO ac05 (n) VALUES (?)', [n]);
      const rows = await client.getAll<{ n: number }>('SELECT n FROM ac05 ORDER BY rowid');
      same(
        rows.map((row) => row.n),
        values,
        'values',
      );
    },
  },
  {
    id: 'AC-06',
    name: 'undefined, booleans, NaN and Infinity are rejected (INVALID_PARAM)',
    run: async (client) => {
      for (const value of [undefined, true, Number.NaN, Number.POSITIVE_INFINITY]) {
        await rejectsWithCode(
          client.getAll('SELECT ? AS v', untyped([value])),
          'INVALID_PARAM',
          `binding ${String(value)}`,
        );
      }
    },
  },
  {
    id: 'AC-07',
    name: 'Library errors become DbError codes',
    run: async (client) => {
      await client.exec(`
        DROP TABLE IF EXISTS ac07_child; DROP TABLE IF EXISTS ac07_parent;
        CREATE TABLE ac07_parent (id INTEGER PRIMARY KEY) STRICT;
        CREATE TABLE ac07_child (
          parent_id INTEGER REFERENCES ac07_parent (id),
          amount INTEGER NOT NULL CHECK (amount > 0),
          name TEXT UNIQUE
        ) STRICT;
        CREATE TRIGGER ac07_mismatch BEFORE INSERT ON ac07_child WHEN NEW.amount = 99
        BEGIN SELECT RAISE(ABORT, 'CATEGORY_TYPE_MISMATCH'); END;
        INSERT INTO ac07_parent (id) VALUES (1);
        INSERT INTO ac07_child (parent_id, amount, name) VALUES (1, 1, 'taken');
      `);
      const insert = (values: SqlParams) =>
        client.run('INSERT INTO ac07_child (parent_id, amount, name) VALUES (?, ?, ?)', values);
      await rejectsWithCode(insert([1, 1, 'taken']), 'UNIQUE', 'duplicate name');
      await rejectsWithCode(insert([42, 1, 'a']), 'FOREIGN_KEY', 'missing parent');
      await rejectsWithCode(insert([1, 0, 'b']), 'CHECK', 'amount 0');
      await rejectsWithCode(insert([1, null, 'c']), 'NOT_NULL', 'amount NULL');
      await rejectsWithCode(insert([1, 99, 'd']), 'CATEGORY_TYPE_MISMATCH', 'trigger');
      await rejectsWithCode(client.getAll('SELEC 1'), 'UNKNOWN', 'syntax error');
    },
  },
  {
    id: 'AC-08',
    name: "A transaction reads its own writes, commits on success and returns work's value",
    run: async (client) => {
      await table(client, 'ac08', 'n INTEGER NOT NULL');
      const value = await client.withTransaction(async (tx) => {
        await tx.run('INSERT INTO ac08 (n) VALUES (?)', [1]);
        await tx.exec('INSERT INTO ac08 (n) VALUES (2)');
        same(await tx.getFirst('SELECT COUNT(*) AS n FROM ac08'), { n: 2 }, 'getFirst inside');
        same(
          await tx.getAll('SELECT n FROM ac08 ORDER BY n'),
          [{ n: 1 }, { n: 2 }],
          'getAll inside',
        );
        return 'done';
      });
      same(value, 'done', 'returned value');
      same(await count(client, 'ac08'), 2, 'rows after commit');
    },
  },
  {
    id: 'AC-09',
    name: 'A failing step rolls back the whole transaction',
    run: async (client) => {
      await table(client, 'ac09', 'n INTEGER NOT NULL CHECK (n > 0)');
      await rejectsWithCode(
        client.withTransaction(async (tx) => {
          await tx.run('INSERT INTO ac09 (n) VALUES (?)', [1]);
          await tx.run('INSERT INTO ac09 (n) VALUES (?)', [0]);
        }),
        'CHECK',
        'second step',
      );
      same(await count(client, 'ac09'), 0, 'rows after rollback');
    },
  },
  {
    id: 'AC-10',
    name: 'A nested transaction joins the outer one',
    run: async (client) => {
      await table(client, 'ac10', 'n INTEGER NOT NULL');
      await client.withTransaction(async (tx) => {
        await tx.run('INSERT INTO ac10 (n) VALUES (?)', [1]);
        await tx.withTransaction(async (inner) => {
          await inner.run('INSERT INTO ac10 (n) VALUES (?)', [2]);
        });
      });
      same(await count(client, 'ac10'), 2, 'rows after nested commit');

      const error = await rejection(
        client.withTransaction(async (tx) => {
          await tx.run('INSERT INTO ac10 (n) VALUES (?)', [3]);
          await tx.withTransaction(async () => {
            throw new Error('inner failure');
          });
        }),
        'nested failure',
      );
      same(error instanceof Error ? error.message : error, 'inner failure', 'error re-thrown');
      same(await count(client, 'ac10'), 2, 'rows after nested rollback');
    },
  },
  {
    id: 'AC-11',
    name: 'A query started during a transaction waits for it to finish',
    run: async (client) => {
      await table(client, 'ac11', 'n INTEGER NOT NULL');
      const order: string[] = [];
      const hold = gate();
      const started = gate();
      const transaction = client.withTransaction(async (tx) => {
        await tx.run('INSERT INTO ac11 (n) VALUES (?)', [1]);
        started.open();
        await hold.opened;
        order.push('commit');
      });
      await started.opened;
      const read = client.getAll<{ n: number }>('SELECT n FROM ac11').then((rows) => {
        order.push('read');
        return rows;
      });
      hold.open();
      await transaction;
      same(await read, [{ n: 1 }], 'rows seen by the waiting query');
      same(order, ['commit', 'read'], 'order');
    },
  },
  {
    id: 'AC-12',
    name: 'Foreign keys are enforced inside a transaction',
    run: async (client) => {
      await client.exec(`
        DROP TABLE IF EXISTS ac12_child; DROP TABLE IF EXISTS ac12_parent;
        CREATE TABLE ac12_parent (id INTEGER PRIMARY KEY) STRICT;
        CREATE TABLE ac12_child (
          parent_id INTEGER NOT NULL REFERENCES ac12_parent (id) ON DELETE RESTRICT
        ) STRICT;
        INSERT INTO ac12_parent (id) VALUES (1);
        INSERT INTO ac12_child (parent_id) VALUES (1);
      `);
      await rejectsWithCode(
        client.withTransaction((tx) =>
          tx.run('INSERT INTO ac12_child (parent_id) VALUES (?)', [2]),
        ),
        'FOREIGN_KEY',
        'insert with missing parent',
      );
      await rejectsWithCode(
        client.withTransaction((tx) => tx.run('DELETE FROM ac12_parent WHERE id = ?', [1])),
        'FOREIGN_KEY',
        'delete a used parent',
      );
    },
  },
  {
    id: 'AC-13',
    name: 'Start-up PRAGMAs: foreign keys on, WAL journal (memory for in-memory databases)',
    run: async (client) => {
      same(await client.getFirst('PRAGMA foreign_keys'), { foreign_keys: 1 }, 'foreign_keys');
      const journal = await client.getFirst<{ journal_mode: string }>('PRAGMA journal_mode');
      check(
        journal?.journal_mode === 'wal' || journal?.journal_mode === 'memory',
        `journal_mode: expected wal or memory, got ${String(journal?.journal_mode)}`,
      );
    },
  },
];
