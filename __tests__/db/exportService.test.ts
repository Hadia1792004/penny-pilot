import { CSV_BOM } from '@/lib/csv';
import {
  buildTransactionsCsv,
  CSV_HEADER,
  exportFileName,
} from '@/features/settings/services/exportService';

import { addCustomCategory, categoryId, insertTransaction, openMigratedDb } from './fixtures';
import type { NodeDb } from './nodeClient';

/** CSV export (FR-SET-05, FEATURES.md §4, D-94) on real SQLite in memory: TC-SET-09 (automated). */

let db: NodeDb;

beforeEach(async () => {
  db = await openMigratedDb();
});

afterEach(() => {
  db.close();
});

/** The file's records without the byte order mark and the final line break. */
const records = (csv: string | null) => {
  if (csv === null) throw new Error('Expected a CSV file');
  expect(csv.startsWith(CSV_BOM)).toBe(true);
  expect(csv.endsWith('\r\n')).toBe(true);
  return csv.slice(CSV_BOM.length, -2).split('\r\n');
};

describe('buildTransactionsCsv', () => {
  it('is null when there are no transactions, so no empty file is shared', async () => {
    await expect(buildTransactionsCsv(db.client)).resolves.toBeNull();
  });

  it('writes the header and one record per transaction, newest first', async () => {
    const food = await categoryId(db.client, 'food_groceries');
    const salary = await categoryId(db.client, 'salary');
    await insertTransaction(db.client, {
      categoryId: food,
      amountMinor: 125050,
      date: '2026-11-10',
      note: 'Lunch',
    });
    await insertTransaction(db.client, {
      type: 'income',
      categoryId: salary,
      amountMinor: 5000000,
      date: '2026-11-15',
    });
    await insertTransaction(db.client, {
      categoryId: food,
      amountMinor: 5,
      date: '2026-01-02',
      note: 'Toffee',
    });

    expect(records(await buildTransactionsCsv(db.client))).toEqual([
      'Date,Type,Category,Amount (Rs),Note',
      '2026-11-15,Income,Salary,50000.00,',
      '2026-11-10,Expense,Food & Groceries,1250.50,Lunch',
      '2026-01-02,Expense,Food & Groceries,0.05,Toffee',
    ]);
  });

  it('uses the documented column order', () => {
    expect(CSV_HEADER).toEqual(['Date', 'Type', 'Category', 'Amount (Rs)', 'Note']);
  });

  it('prefixes a note starting with = so a spreadsheet does not run it (TC-SET-09)', async () => {
    const food = await categoryId(db.client, 'food_groceries');
    await insertTransaction(db.client, { categoryId: food, note: '=HYPERLINK("http://x")' });
    await insertTransaction(db.client, { categoryId: food, note: '@SUM(1)' });

    const lines = records(await buildTransactionsCsv(db.client));
    expect(lines).toContain(
      '2026-11-12,Expense,Food & Groceries,1250.50,"\'=HYPERLINK(""http://x"")"',
    );
    expect(lines).toContain("2026-11-12,Expense,Food & Groceries,1250.50,'@SUM(1)");
  });

  it('protects category names too, and quotes commas, quotes and line breaks', async () => {
    const odd = await addCustomCategory(db.client, '-Misc, "odd"');
    await insertTransaction(db.client, { categoryId: odd, note: 'two\nlines' });

    expect(await buildTransactionsCsv(db.client)).toBe(
      `${CSV_BOM}Date,Type,Category,Amount (Rs),Note\r\n` +
        `2026-11-12,Expense,"'-Misc, ""odd""",1250.50,"two\nlines"\r\n`,
    );
  });

  it('names archived categories by name only', async () => {
    const gym = await addCustomCategory(db.client, 'Gym');
    await insertTransaction(db.client, { categoryId: gym });
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [gym]);

    expect(records(await buildTransactionsCsv(db.client))[1]).toBe(
      '2026-11-12,Expense,Gym,1250.50,',
    );
  });
});

describe('exportFileName', () => {
  it('follows the documented pattern', () => {
    expect(exportFileName('2026-11-16')).toBe('penny-pilot-transactions-2026-11-16.csv');
  });
});
