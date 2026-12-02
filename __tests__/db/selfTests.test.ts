import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

import { createDbClient, openDb } from '@/db/client';
import { ADAPTER_CONTRACT } from '@/dev/adapterContract';
import { runSelfTests, SELF_TESTS, type SelfTestDatabase } from '@/dev/selfTests';

import { createNodeDriver, openRawNodeDatabase } from './nodeClient';

/** Diagnostics self-tests (TESTING_STRATEGY.md §4.4) against real SQLite on a temporary file. */

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'hisaab-selftest-'));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

/** A temporary file database like the phone's `hisaab_selftest.db`. */
function fileDatabase({ startupPragmas = true } = {}): SelfTestDatabase & {
  closed: () => boolean;
} {
  const path = join(directory, 'hisaab_selftest.db');
  const copy = join(directory, 'hisaab_selftest_copy.db');
  let raw: DatabaseSync | null = null;
  const open = async () => {
    raw = openRawNodeDatabase(path);
    const driver = createNodeDriver(raw);
    return startupPragmas ? openDb(driver) : createDbClient(driver);
  };
  const close = () => {
    if (raw?.isOpen) raw.close();
  };
  return {
    open,
    reopen: async () => {
      close();
      return open();
    },
    dispose: async () => {
      close();
      rmSync(path, { force: true });
      rmSync(copy, { force: true });
      return true;
    },
    copyPath: () => copy,
    closed: () => !raw?.isOpen,
  };
}

describe('runSelfTests', () => {
  it('passes every self-test and every adapter contract case on real SQLite', async () => {
    const report = await runSelfTests(fileDatabase());

    const failures = report.results.filter((result) => !result.passed);
    expect(failures).toEqual([]);
    expect(report.total).toBe(SELF_TESTS.length + ADAPTER_CONTRACT.length);
    expect(report.passed).toBe(report.total);
    expect(report.sqliteVersion).toMatch(/^3\.\d+\.\d+$/);
    expect(report.cleanedUp).toBe(true);
  });

  it('defines DEV-01 to DEV-19 in order (DEV-17 and DEV-18 for migration 2, D-101; DEV-19 D-122)', () => {
    expect(SELF_TESTS.map((test) => test.id)).toEqual(
      Array.from({ length: 19 }, (_, i) => `DEV-${String(i + 1).padStart(2, '0')}`),
    );
  });

  it('reports failures without stopping, e.g. when the start-up PRAGMAs are missing', async () => {
    const report = await runSelfTests(fileDatabase({ startupPragmas: false }));

    const failed = report.results.filter((result) => !result.passed).map((result) => result.id);
    expect(failed).toContain('DEV-03');
    expect(failed).toContain('DEV-09');
    expect(failed).toContain('AC-12');
    expect(report.results.find((result) => result.id === 'DEV-03')?.message).toMatch(
      /foreign_keys/,
    );
    // The run went on to the end.
    expect(report.total).toBe(SELF_TESTS.length + ADAPTER_CONTRACT.length);
  });

  it('closes and deletes the temporary database even when it cannot be opened', async () => {
    const dispose = jest.fn(async () => false);
    const report = await runSelfTests({
      open: () => Promise.reject(new Error('unable to open database file')),
      reopen: () => Promise.reject(new Error('unused')),
      dispose,
      copyPath: () => null,
    });

    expect(report.results).toEqual([
      {
        id: 'OPEN',
        name: 'Open the temporary database',
        passed: false,
        message: 'unable to open database file',
      },
    ]);
    expect(report.passed).toBe(0);
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(report.cleanedUp).toBe(false);
  });

  it('leaves the file closed after the run', async () => {
    const database = fileDatabase();

    await runSelfTests(database);

    expect(database.closed()).toBe(true);
  });
});
