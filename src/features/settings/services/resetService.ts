import type { DbClient } from '@/db/client';
import { deleteAllBudgets } from '@/db/repositories/budgetRepository';
import {
  countCategories,
  deleteCustomCategories,
  moveDefaultNamesAside,
  restoreDefaultCategory,
} from '@/db/repositories/categoryRepository';
import { deleteAllTransactions } from '@/db/repositories/transactionRepository';
import { DEFAULT_CATEGORY_SEED } from '@/db/seed';

/** The reset could not restore the defaults; the transaction rolls back and nothing changes. */
export class ResetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ResetError';
  }
}

/**
 * Reset all data (FR-SET-03, D-26, DATABASE_DESIGN.md §8.2) in **one** transaction (NFR-05):
 * deletes every transaction, then every budget record, then every custom category — budgets
 * first, because they block deleting a category they refer to (D-53) — and restores the 13
 * defaults from the frozen seed (D-56). Settings, including the theme and the onboarding flag,
 * are not touched, so Welcome is not shown again (FR-ONB-02). If any step fails, everything is
 * rolled back and the error is re-thrown. Rows never uploaded are removed for good; rows already
 * synced are marked deleted, so the reset can reach the cloud copy later (D-101). The
 * pre-migration copies are deleted by the caller (`useResetAllData`), outside this transaction.
 */
export async function resetAllData(
  db: DbClient,
  now: string = new Date().toISOString(),
): Promise<void> {
  await db.withTransaction(async (tx) => {
    await deleteAllTransactions(tx, now);
    await deleteAllBudgets(tx, now);
    await deleteCustomCategories(tx, now);
    await moveDefaultNamesAside(tx);
    for (const seed of DEFAULT_CATEGORY_SEED) {
      if ((await restoreDefaultCategory(tx, seed, now)) !== 1) {
        throw new ResetError(`Default category ${seed.defaultKey} is missing.`);
      }
    }
    const remaining = await countCategories(tx);
    if (remaining !== DEFAULT_CATEGORY_SEED.length) {
      throw new ResetError(
        `Expected ${DEFAULT_CATEGORY_SEED.length} categories, found ${remaining}.`,
      );
    }
  });
}
