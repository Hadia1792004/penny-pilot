import {
  checkParams,
  classifyDbError,
  createDbClient,
  DbError,
  openDb,
  STARTUP_PRAGMAS,
  TRIGGER_ERROR_CODES,
  type DbDriver,
  type SqlParams,
} from './client';

/** Simulates a JavaScript caller that bypasses the `SqlValue` type. */
function untyped(values: unknown[]): SqlParams {
  return values as SqlParams;
}

/** Records every driver call, so the core's behaviour can be checked without a database. */
function fakeDriver(overrides: Partial<DbDriver> = {}) {
  const calls: string[] = [];
  const driver: DbDriver = {
    run: async (sql) => {
      calls.push(sql);
      return { changes: 1, lastInsertRowId: 1 };
    },
    getAll: async (sql) => {
      calls.push(sql);
      return [];
    },
    exec: async (sql) => {
      calls.push(sql);
    },
    ...overrides,
  };
  return { driver, calls };
}

describe('classifyDbError', () => {
  it.each(TRIGGER_ERROR_CODES)('recognises the trigger code %s', (code) => {
    expect(classifyDbError(new Error(code)).code).toBe(code);
  });

  it('reads codes from the expo-sqlite message format on Android', () => {
    const wrapped = (text: string) =>
      new Error(
        `Call to function 'NativeStatement.runAsync' has been rejected.\n→ Caused by: Error code 19: ${text}`,
      );

    expect(classifyDbError(wrapped('FOREIGN KEY constraint failed')).code).toBe('FOREIGN_KEY');
    expect(classifyDbError(wrapped('CATEGORY_ARCHIVED')).code).toBe('CATEGORY_ARCHIVED');
  });

  it.each([
    ['UNIQUE constraint failed: budgets.category_id', 'UNIQUE'],
    ['FOREIGN KEY constraint failed', 'FOREIGN_KEY'],
    ['CHECK constraint failed: amount_minor > 0', 'CHECK'],
    ['NOT NULL constraint failed: transactions.date', 'NOT_NULL'],
    ['near "SELEC": syntax error', 'UNKNOWN'],
  ])('maps "%s" to %s', (message, code) => {
    expect(classifyDbError(new Error(message)).code).toBe(code);
  });

  it('does not confuse codes that share a prefix', () => {
    expect(classifyDbError(new Error('CATEGORY_TYPE_IMMUTABLE')).code).toBe(
      'CATEGORY_TYPE_IMMUTABLE',
    );
    expect(classifyDbError(new Error('XCATEGORY_ARCHIVED')).code).toBe('UNKNOWN');
  });

  it('keeps an existing DbError and accepts non-Error values', () => {
    const existing = new DbError('CHECK', 'detail');

    expect(classifyDbError(existing)).toBe(existing);
    expect(classifyDbError('plain text')).toMatchObject({ code: 'UNKNOWN', detail: 'plain text' });
  });

  it('keeps the original message only as development detail', () => {
    const error = classifyDbError(new Error('UNIQUE constraint failed: categories.name'));

    expect(error).toBeInstanceOf(DbError);
    expect(error.name).toBe('DbError');
    expect(error.detail).toBe('UNIQUE constraint failed: categories.name');
  });
});

describe('checkParams', () => {
  it('accepts strings, finite numbers and null', () => {
    expect(() => checkParams(['a', 0, -1.5, null])).not.toThrow();
  });

  it.each([[undefined], [false], [Number.NaN], [Number.NEGATIVE_INFINITY], [{}]])(
    'rejects %p with INVALID_PARAM',
    (value) => {
      expect(() => checkParams(untyped([value]))).toThrow(
        expect.objectContaining({ code: 'INVALID_PARAM' }),
      );
    },
  );
});

describe('createDbClient', () => {
  it('rejects bigint and unsafe integers in results', async () => {
    const { driver } = fakeDriver({
      getAll: async () => [{ n: BigInt(1) }],
      run: async () => ({ changes: 1, lastInsertRowId: 2 ** 53 }),
    });
    const client = createDbClient(driver);

    await expect(client.getAll('SELECT n')).rejects.toMatchObject({ code: 'UNKNOWN' });
    await expect(client.run('INSERT')).rejects.toMatchObject({ code: 'UNKNOWN' });
  });

  it('runs BEGIN IMMEDIATE and COMMIT around the work', async () => {
    const { driver, calls } = fakeDriver();

    await createDbClient(driver).withTransaction((tx) => tx.run('INSERT 1'));

    expect(calls).toEqual(['BEGIN IMMEDIATE', 'INSERT 1', 'COMMIT']);
  });

  it('rolls back and re-throws the original error, even if ROLLBACK itself fails', async () => {
    const calls: string[] = [];
    const { driver } = fakeDriver({
      exec: async (sql) => {
        calls.push(sql);
        if (sql === 'ROLLBACK') throw new Error('no transaction is active');
      },
    });
    const failure = new Error('validation failed');

    await expect(
      createDbClient(driver).withTransaction(async () => {
        throw failure;
      }),
    ).rejects.toBe(failure);
    expect(calls).toEqual(['BEGIN IMMEDIATE', 'ROLLBACK']);
  });

  it('refuses a transaction client that is used after the transaction ended', async () => {
    const client = createDbClient(fakeDriver().driver);
    const leaked = await client.withTransaction(async (tx) => tx);

    await expect(leaked.run('INSERT')).rejects.toMatchObject({ code: 'UNKNOWN' });
    await expect(leaked.getFirst('SELECT')).rejects.toMatchObject({ code: 'UNKNOWN' });
    await expect(leaked.getAll('SELECT')).rejects.toMatchObject({ code: 'UNKNOWN' });
    await expect(leaked.exec('SELECT')).rejects.toMatchObject({ code: 'UNKNOWN' });
    await expect(leaked.withTransaction(async () => 1)).rejects.toMatchObject({ code: 'UNKNOWN' });
  });

  it('keeps serving queries after a failed one', async () => {
    const { driver } = fakeDriver({
      getAll: async (sql) => {
        if (sql === 'BAD') throw new Error('near "BAD": syntax error');
        return [{ ok: 1 }];
      },
    });
    const client = createDbClient(driver);

    await expect(client.getAll('BAD')).rejects.toMatchObject({ code: 'UNKNOWN' });
    await expect(client.getFirst('GOOD')).resolves.toEqual({ ok: 1 });
  });

  it('openDb runs the start-up PRAGMAs first', async () => {
    const { driver, calls } = fakeDriver();

    await openDb(driver);

    expect(calls).toEqual([STARTUP_PRAGMAS]);
    expect(STARTUP_PRAGMAS).toContain('PRAGMA foreign_keys = ON');
    expect(STARTUP_PRAGMAS).toContain('PRAGMA journal_mode = WAL');
  });
});
