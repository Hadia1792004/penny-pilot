import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { DatabaseSync } from 'node:sqlite';

import { createDbClient, type DbClient } from '@/db/client';
import { ADAPTER_CONTRACT, ContractFailure } from '@/dev/adapterContract';

import { createNodeDriver, openNodeDb, openRawNodeDatabase, type NodeDb } from './nodeClient';

/** The adapter contract (APP_ARCHITECTURE.md §4.2) against NodeDbClient and real SQLite. */
describe('adapter contract — NodeDbClient (node:sqlite)', () => {
  let db: NodeDb;

  beforeEach(async () => {
    db = await openNodeDb();
  });

  afterEach(() => {
    db.close();
  });

  it.each(ADAPTER_CONTRACT.map((testCase) => [`${testCase.id} ${testCase.name}`, testCase]))(
    '%s',
    async (_title, testCase) => {
      await testCase.run(db.client);
    },
  );

  it('passes every case in one shared database, as Diagnostics runs them', async () => {
    for (const testCase of ADAPTER_CONTRACT) await testCase.run(db.client);
  });

  it('uses the WAL journal for a file database, as on the phone (AC-13)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'hisaab-'));
    const fileDb = await openNodeDb(join(dir, 'test.db'));
    try {
      await expect(fileDb.client.getFirst('PRAGMA journal_mode')).resolves.toEqual({
        journal_mode: 'wal',
      });
    } finally {
      fileDb.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('defines AC-01 to AC-13 in order', () => {
    expect(ADAPTER_CONTRACT.map((testCase) => testCase.id)).toEqual(
      Array.from({ length: 13 }, (_, i) => `AC-${String(i + 1).padStart(2, '0')}`),
    );
  });
});

/** The contract must catch broken adapters, not only pass correct ones. */
describe('adapter contract — detects broken adapters', () => {
  let raw: DatabaseSync;

  beforeEach(() => {
    raw = openRawNodeDatabase();
  });

  afterEach(() => {
    raw.close();
  });

  const run = (id: string, client: DbClient) => {
    const testCase = ADAPTER_CONTRACT.find((candidate) => candidate.id === id);
    if (!testCase) throw new Error(`Unknown case ${id}`);
    return testCase.run(client);
  };

  it('AC-12 and AC-13 fail when the start-up PRAGMAs were not run (foreign keys off)', async () => {
    const client = createDbClient(createNodeDriver(raw));

    await expect(run('AC-12', client)).rejects.toThrow(ContractFailure);
    await expect(run('AC-13', client)).rejects.toThrow(/foreign_keys/);
  });

  it('AC-03 fails for null-prototype rows, and AC-06 when parameters are not checked', async () => {
    const driver = createNodeDriver(raw);
    const nullPrototypeRows: DbClient = {
      ...createDbClient(driver),
      getAll: async <T>(sql: string, params: readonly (string | number | null)[] = []) =>
        raw.prepare(sql).all(...params) as T[],
    };
    const unchecked: DbClient = {
      ...createDbClient(driver),
      getAll: async () => [],
    };

    await expect(run('AC-03', nullPrototypeRows)).rejects.toThrow('rows are plain objects');
    await expect(run('AC-06', unchecked)).rejects.toThrow(/expected an error, but it succeeded/);
  });

  it('AC-11 fails when queries are not queued behind an open transaction', async () => {
    const queued = createDbClient(createNodeDriver(raw));
    const unqueued: DbClient = {
      ...queued,
      getAll: async <T>(sql: string) =>
        raw
          .prepare(sql)
          .all()
          .map((row) => ({ ...row })) as T[],
    };
    await queued.exec('PRAGMA foreign_keys = ON');

    await expect(run('AC-11', unqueued)).rejects.toThrow(/order/);
  });
});
