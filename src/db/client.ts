/**
 * DbClient — the database interface repositories use (APP_ARCHITECTURE.md §4, D-55).
 *
 * Every rule of the adapter contract (§4.2) lives here, once: parameter and result checks, error
 * codes, and transactions. Each library is wrapped by a thin `DbDriver` (`expoClient.ts` on the
 * phone, `node:sqlite` in tests), so both adapters behave the same.
 */

/** A value that can be bound to a `?` parameter. Booleans are passed as 0/1 by the caller. */
export type SqlValue = string | number | null;

/** Positional parameters for `?` placeholders — the only parameter style in the project. */
export type SqlParams = readonly SqlValue[];

export type RunResult = { changes: number; lastInsertRowId: number };

export interface DbClient {
  run(sql: string, params?: SqlParams): Promise<RunResult>;
  /** The first row, or `null` when there is none. Add `LIMIT 1` when many rows could match. */
  getFirst<T>(sql: string, params?: SqlParams): Promise<T | null>;
  getAll<T>(sql: string, params?: SqlParams): Promise<T[]>;
  /** Runs SQL without parameters: schema changes and PRAGMAs only, never user input. */
  exec(sql: string): Promise<void>;
  /**
   * Runs `work` in one transaction: commits when it resolves, rolls back and re-throws when it
   * rejects. Inside `work`, use only `tx`; calling `withTransaction` on `tx` joins the same
   * transaction. Other queries wait until the transaction ends (§4.1).
   */
  withTransaction<T>(work: (tx: DbClient) => Promise<T>): Promise<T>;
}

/** Minimal wrapper around one SQLite library; `createDbClient` adds the contract rules. */
export type DbDriver = {
  run(sql: string, params: SqlParams): Promise<RunResult>;
  getAll(sql: string, params: SqlParams): Promise<Record<string, unknown>[]>;
  exec(sql: string): Promise<void>;
};

/**
 * Codes raised by the schema's triggers (DATABASE_DESIGN.md §11; migration 2 adds UID_IMMUTABLE,
 * migration 4 LOCAL_ONLY_KEPT).
 */
export const TRIGGER_ERROR_CODES = [
  'CATEGORY_TYPE_MISMATCH',
  'CATEGORY_ARCHIVED',
  'CATEGORY_TYPE_IMMUTABLE',
  'DEFAULT_CATEGORY_NOT_DELETABLE',
  'BUDGET_CATEGORY_NOT_EXPENSE',
  'UID_IMMUTABLE',
  'LOCAL_ONLY_KEPT',
] as const;

export type DbErrorCode =
  | (typeof TRIGGER_ERROR_CODES)[number]
  | 'UNIQUE'
  | 'FOREIGN_KEY'
  | 'CHECK'
  | 'NOT_NULL'
  | 'INVALID_PARAM'
  | 'UNKNOWN';

/** A database error with a stable code; `src/db/errors.ts` maps codes to user messages. */
export class DbError extends Error {
  readonly code: DbErrorCode;
  /** The library's original message, for development logs only — never shown to the user. */
  readonly detail: string;

  constructor(code: DbErrorCode, detail: string) {
    super(`${code}: ${detail}`);
    this.name = 'DbError';
    this.code = code;
    this.detail = detail;
  }
}

/** SQLite's own constraint messages, which both libraries pass through unchanged. */
const CONSTRAINT_MESSAGES: readonly (readonly [string, DbErrorCode])[] = [
  ['UNIQUE constraint failed', 'UNIQUE'],
  ['FOREIGN KEY constraint failed', 'FOREIGN_KEY'],
  ['CHECK constraint failed', 'CHECK'],
  ['NOT NULL constraint failed', 'NOT_NULL'],
];

/**
 * Converts any library error into a `DbError`, by message text only: the numeric codes differ
 * between libraries (expo-sqlite reports "Error code 19: …", node:sqlite errcode 787).
 */
export function classifyDbError(error: unknown): DbError {
  if (error instanceof DbError) return error;
  const message = error instanceof Error ? error.message : String(error);
  const trigger = TRIGGER_ERROR_CODES.find((code) => new RegExp(`\\b${code}\\b`).test(message));
  if (trigger) return new DbError(trigger, message);
  const constraint = CONSTRAINT_MESSAGES.find(([text]) => message.includes(text));
  return new DbError(constraint ? constraint[1] : 'UNKNOWN', message);
}

/** Rejects values SQLite would bind wrongly: `undefined`, booleans, `NaN`, `Infinity`, objects. */
export function checkParams(params: SqlParams): void {
  params.forEach((value: unknown, index) => {
    const bindable =
      value === null ||
      typeof value === 'string' ||
      (typeof value === 'number' && Number.isFinite(value));
    if (!bindable) {
      throw new DbError(
        'INVALID_PARAM',
        `Parameter ${index + 1} cannot be bound (${typeof value} ${String(value)}).`,
      );
    }
  });
}

/** Results must not leak `bigint` or integers JavaScript cannot represent exactly. */
function checkNumber(value: unknown, what: string): void {
  if (typeof value === 'bigint' || (Number.isInteger(value) && !Number.isSafeInteger(value))) {
    throw new DbError('UNKNOWN', `${what} is not a safe integer (${String(value)}).`);
  }
}

function checkRows(rows: Record<string, unknown>[]): void {
  for (const row of rows) {
    for (const [column, value] of Object.entries(row)) checkNumber(value, `Column "${column}"`);
  }
}

function checkRunResult(result: RunResult): void {
  checkNumber(result.changes, 'changes');
  checkNumber(result.lastInsertRowId, 'lastInsertRowId');
}

/** Runs tasks one at a time, in call order; a failed task does not stop the ones after it. */
function createQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = tail.then(task);
    tail = result.catch(() => undefined);
    return result;
  };
}

/** Calls the driver directly; library errors become `DbError`s. */
function createDirectClient(driver: DbDriver) {
  async function call<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      throw classifyDbError(error);
    }
  }
  return {
    run: (sql: string, params: SqlParams = []) =>
      call(async () => {
        checkParams(params);
        const result = await driver.run(sql, params);
        checkRunResult(result);
        return result;
      }),
    getAll: <T>(sql: string, params: SqlParams = []) =>
      call(async () => {
        checkParams(params);
        const rows = await driver.getAll(sql, params);
        checkRows(rows);
        return rows as T[];
      }),
    exec: (sql: string) => call(() => driver.exec(sql)),
  };
}

/** Wraps a driver in the contract rules. Use `openDb` to also run the start-up PRAGMAs. */
export function createDbClient(driver: DbDriver): DbClient {
  const direct = createDirectClient(driver);
  const enqueue = createQueue();

  async function transaction<T>(work: (tx: DbClient) => Promise<T>): Promise<T> {
    let active = true;
    const ensureActive = () => {
      if (!active) throw new DbError('UNKNOWN', 'The transaction has already finished.');
    };
    const tx: DbClient = {
      run: async (sql, params) => {
        ensureActive();
        return direct.run(sql, params);
      },
      getFirst: async <R>(sql: string, params?: SqlParams) => {
        ensureActive();
        const rows = await direct.getAll<R>(sql, params);
        return rows[0] ?? null;
      },
      getAll: async <R>(sql: string, params?: SqlParams) => {
        ensureActive();
        return direct.getAll<R>(sql, params);
      },
      exec: async (sql) => {
        ensureActive();
        return direct.exec(sql);
      },
      // A nested call joins this transaction: no second BEGIN (§4.1 rule 3).
      withTransaction: async (inner) => {
        ensureActive();
        return inner(tx);
      },
    };

    await direct.exec('BEGIN IMMEDIATE');
    try {
      const value = await work(tx);
      active = false;
      await direct.exec('COMMIT');
      return value;
    } catch (error) {
      active = false;
      try {
        await driver.exec('ROLLBACK');
      } catch {
        // SQLite may already have rolled back; keep the original error.
      }
      // Errors from `work` (validation, services) are re-thrown unchanged (§4.1 rule 4).
      throw error;
    }
  }

  return {
    run: (sql, params) => enqueue(() => direct.run(sql, params)),
    getFirst: <T>(sql: string, params?: SqlParams) =>
      enqueue(async () => (await direct.getAll<T>(sql, params))[0] ?? null),
    getAll: <T>(sql: string, params?: SqlParams) => enqueue(() => direct.getAll<T>(sql, params)),
    exec: (sql) => enqueue(() => direct.exec(sql)),
    withTransaction: (work) => enqueue(() => transaction(work)),
  };
}

/** The start-up PRAGMAs run on every connection (DATABASE_DESIGN.md §8, DBT-MIG-05). */
export const STARTUP_PRAGMAS = 'PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;';

/** Creates the client and runs the start-up PRAGMAs; migrations follow (task 3). */
export async function openDb(driver: DbDriver): Promise<DbClient> {
  const client = createDbClient(driver);
  await client.exec(STARTUP_PRAGMAS);
  return client;
}
