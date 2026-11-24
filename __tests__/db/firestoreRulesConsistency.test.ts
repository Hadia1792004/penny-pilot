import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { CATEGORY_NAME_MAX_LENGTH, MAX_AMOUNT_MINOR, NOTE_MAX_LENGTH } from '@/constants/limits';
import { DEFAULT_CATEGORY_UIDS } from '@/db/migrations/002_sync_groundwork';
import { deleteTransaction } from '@/db/repositories/transactionRepository';
import { syncNow, type SyncCollection } from '@/features/sync/services/syncService';
import { CATEGORY_COLOR_TOKENS } from '@/theme/colors';

import {
  addCustomCategory,
  categoryId,
  insertBudget,
  insertTransaction,
  openMigratedDb,
} from './fixtures';
import { fakeCloud } from './fakeCloud';
import type { NodeDb } from './nodeClient';

/**
 * The app and `firestore.rules` agree (D-112, D-113): every document the real sync uploads has
 * exactly the fields its rule allows, under the id the rule expects, and the rules use the app's
 * fixed default-category ids, colours and limits. This reads the rules as text; whether Firestore
 * refuses bad data is tested only by the emulator tests (Phase 9, TESTING_STRATEGY.md §7.13).
 */

const RULES = readFileSync(join(__dirname, '..', '..', 'firestore.rules'), 'utf8');

/** The text of `function <name>(…) { … }` in the rules. */
function ruleFunction(name: string): string {
  const start = RULES.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`firestore.rules has no function ${name}`);
  const end = RULES.indexOf('\n    }\n', start);
  return RULES.slice(start, end);
}

function quoted(list: string): string[] {
  return [...list.matchAll(/'([^']+)'/g)].map((match) => match[1] ?? '');
}

/** The field list of `hasExactly([...])` in a rule function. */
function allowedFields(name: string): string[] {
  const list = /hasExactly\(\[([^\]]*)\]\)/.exec(ruleFunction(name))?.[1];
  if (list === undefined) throw new Error(`${name} has no hasExactly list`);
  return quoted(list).sort();
}

function numbers(source: string, pattern: RegExp): number[] {
  const match = pattern.exec(source);
  if (!match) throw new Error(`Not found in firestore.rules: ${pattern}`);
  return match.slice(1).map(Number);
}

const RULE_FOR: Record<SyncCollection, string> = {
  categories: 'isCategory',
  transactions: 'isTransaction',
  budgets: 'isBudget',
};

let db: NodeDb;
let tick = 0;
const later = () => {
  tick += 1;
  return new Date(Date.parse('2026-11-20T10:00:00.000Z') + tick * 1000).toISOString();
};

beforeEach(async () => {
  db = await openMigratedDb();
});

afterEach(() => {
  db.close();
});

describe('firestore.rules and the app', () => {
  it('every uploaded document has exactly the fields its rule allows', async () => {
    const cloud = fakeCloud();
    const food = await categoryId(db.client, 'food_groceries');
    const gym = await addCustomCategory(db.client, 'Gym');
    await insertTransaction(db.client, { categoryId: food, note: 'Lunch' });
    await insertTransaction(db.client, { categoryId: gym, note: null });
    const gone = await insertTransaction(db.client, { categoryId: food });
    await insertBudget(db.client, null, '2026-11', 5000000);
    await insertBudget(db.client, gym, '2026-11', 2000000);
    await insertBudget(db.client, food, '2026-10', null);
    await syncNow(db.client, cloud.store, later);
    // A deletion marker is uploaded as an update of the same document.
    await deleteTransaction(db.client, gone.lastInsertRowId, later());
    await syncNow(db.client, cloud.store, later);

    for (const collection of Object.keys(RULE_FOR) as SyncCollection[]) {
      const documents = [...cloud.collections[collection].values()];
      expect(documents.length).toBeGreaterThan(0);
      const expected = allowedFields(RULE_FOR[collection]);
      for (const stored of documents) {
        // The Firestore adapter adds `syncedAt` (the server's time) to every write.
        expect([...Object.keys(stored.data), 'syncedAt'].sort()).toEqual(expected);
      }
    }
    const deleted = [...cloud.collections.transactions.values()].filter(
      (stored) => stored.data.deletedAt !== null,
    );
    expect(deleted).toHaveLength(1);
  });

  it('uploads defaults under their fixed ids and budgets under the ids the rules expect', async () => {
    const cloud = fakeCloud();
    const gym = await addCustomCategory(db.client, 'Gym');
    await insertBudget(db.client, null, '2026-11', 5000000);
    await insertBudget(db.client, gym, '2026-11', 2000000);
    await syncNow(db.client, cloud.store, later);

    const defaults = [...cloud.collections.categories.entries()].filter(
      ([, stored]) => stored.data.isDefault === true,
    );
    expect(defaults).toHaveLength(Object.keys(DEFAULT_CATEGORY_UIDS).length);
    for (const [id, stored] of defaults) {
      expect(DEFAULT_CATEGORY_UIDS[String(stored.data.defaultKey)]).toBe(id);
    }
    for (const [id, stored] of cloud.collections.budgets.entries()) {
      const category = stored.data.categoryUid;
      expect(id).toBe(
        `${category === null ? 'overall' : String(category)}_${stored.data.effectiveMonth}`,
      );
    }
  });

  it('lists the same fixed default-category ids as the app', () => {
    const pairs = [
      ...ruleFunction('defaultCategoryUids').matchAll(/'([a-z_]+)':\s*'([0-9a-f-]{36})'/g),
    ].map((match) => [match[1], match[2]]);

    expect(Object.fromEntries(pairs)).toEqual(DEFAULT_CATEGORY_UIDS);
  });

  it('allows exactly the app category colours', () => {
    const list = /data\.color in \[([^\]]*)\]/.exec(ruleFunction('isCategory'))?.[1] ?? '';

    expect(quoted(list).sort()).toEqual([...CATEGORY_COLOR_TOKENS].sort());
  });

  it('uses the app limits for names, notes and amounts', () => {
    expect(
      numbers(ruleFunction('isCategory'), /isTrimmedText\(data\.name, (\d+), (\d+)\)/),
    ).toEqual([1, CATEGORY_NAME_MAX_LENGTH]);
    expect(
      numbers(ruleFunction('isTransaction'), /isTrimmedText\(data\.note, (\d+), (\d+)\)/),
    ).toEqual([1, NOTE_MAX_LENGTH]);
    expect(numbers(ruleFunction('isAmount'), /value >= (\d+) && value <= (\d+)/)).toEqual([
      1,
      MAX_AMOUNT_MINOR,
    ]);
  });
});
