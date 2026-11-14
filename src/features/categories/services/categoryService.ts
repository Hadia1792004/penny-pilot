import type { DbClient } from '@/db/client';
import {
  deleteCategory as deleteRow,
  findCategoryByName,
  getCategoryById,
  getCategoryUsage as getUsage,
  insertCategory,
  listAllCategories as listAllRows,
  listCategories as listRows,
  setCategoryArchived,
  updateCategoryDetails,
  type Category,
  type CategoryUsage,
} from '@/db/repositories/categoryRepository';
import type { TransactionType } from '@/lib/money';
import { categoryCreateSchema, categoryUpdateSchema } from '@/validation/category';

/**
 * Category business rules (APP_ARCHITECTURE.md §3.2, FR-CAT-02–06, D-53). Every write
 * re-validates its input with Zod; checks that need stored data run inside the same database
 * transaction as the write. The constraints and triggers of migration 1 are the final safeguard.
 * Ending a budget when archiving (FR-CAT-07) is connected in Phase 5 (D-61). No React or UI code.
 */

export type CategoryErrorCode =
  | 'INVALID_INPUT'
  | 'CATEGORY_NOT_FOUND'
  | 'DUPLICATE_CATEGORY_NAME'
  | 'DEFAULT_CATEGORY_NOT_DELETABLE'
  | 'CATEGORY_IN_USE'
  | 'CATEGORY_HAS_BUDGET_HISTORY';

/** What the screen needs to word the message (UI_UX_AND_BRANDING.md §5.10). */
export type CategoryErrorDetails = {
  /** DUPLICATE_CATEGORY_NAME: the stored name and type of the existing category. */
  duplicate?: { name: string; type: TransactionType; archived: boolean };
  /** CATEGORY_IN_USE: how many transactions use the category. */
  transactionCount?: number;
};

export class CategoryError extends Error {
  readonly code: CategoryErrorCode;
  readonly details: CategoryErrorDetails;

  constructor(code: CategoryErrorCode, detail: string, details: CategoryErrorDetails = {}) {
    super(`${code}: ${detail}`);
    this.name = 'CategoryError';
    this.code = code;
    this.details = details;
  }
}

const systemNow = (): string => new Date().toISOString();

function invalid(issues: { path: PropertyKey[] }[]): CategoryError {
  const fields = issues.map((issue) => issue.path.join('.')).join(', ');
  return new CategoryError('INVALID_INPUT', `Invalid field(s): ${fields}.`);
}

/** No other category of `type` may have the same name, ignoring case (FR-CAT-03). */
async function checkUniqueName(
  tx: DbClient,
  type: TransactionType,
  name: string,
  exceptId: number | null,
): Promise<void> {
  const existing = await findCategoryByName(tx, type, name, exceptId);
  if (existing) {
    throw new CategoryError(
      'DUPLICATE_CATEGORY_NAME',
      `Category ${existing.id} already has this name.`,
      { duplicate: { name: existing.name, type, archived: existing.isArchived } },
    );
  }
}

async function requireCategory(db: DbClient, id: number): Promise<Category> {
  const category = await getCategoryById(db, id);
  if (!category) throw new CategoryError('CATEGORY_NOT_FOUND', `No category ${id}.`);
  return category;
}

/** The active or archived categories of `type`, in display order (§5.9). */
export function listCategories(
  db: DbClient,
  type: TransactionType,
  archived: boolean,
): Promise<Category[]> {
  return listRows(db, type, archived);
}

/** Every category, active and archived, for the history filter (§5.5). */
export function listAllCategories(db: DbClient): Promise<Category[]> {
  return listAllRows(db);
}

/** One category, or `null` when no category has this id. */
export function getCategory(db: DbClient, id: number): Promise<Category | null> {
  return getCategoryById(db, id);
}

/** Adds a custom category (FR-CAT-02) after the existing ones and returns its id. */
export async function createCategory(
  db: DbClient,
  input: unknown,
  now: string = systemNow(),
): Promise<number> {
  const result = categoryCreateSchema.safeParse(input);
  if (!result.success) throw invalid(result.error.issues);
  const values = result.data;
  return db.withTransaction(async (tx) => {
    await checkUniqueName(tx, values.type, values.name, null);
    return insertCategory(tx, values, now);
  });
}

/**
 * Changes a category's name, icon and colour (FR-CAT-04); defaults included. The type cannot
 * change: the schema rejects it, and the database trigger would too.
 */
export async function updateCategory(
  db: DbClient,
  id: number,
  input: unknown,
  now: string = systemNow(),
): Promise<void> {
  const result = categoryUpdateSchema.safeParse(input);
  if (!result.success) throw invalid(result.error.issues);
  const values = result.data;
  await db.withTransaction(async (tx) => {
    const category = await requireCategory(tx, id);
    await checkUniqueName(tx, category.type, values.name, id);
    await updateCategoryDetails(tx, id, values, now);
  });
}

async function setArchived(db: DbClient, id: number, archived: boolean, now: string) {
  if ((await setCategoryArchived(db, id, archived, now)) === 0) {
    throw new CategoryError('CATEGORY_NOT_FOUND', `No category ${id}.`);
  }
}

/** Hides a category from pickers for new transactions; history keeps it (FR-CAT-05). */
export function archiveCategory(db: DbClient, id: number, now: string = systemNow()) {
  return setArchived(db, id, true, now);
}

/** Makes an archived category available again (FR-CAT-05). */
export function restoreCategory(db: DbClient, id: number, now: string = systemNow()) {
  return setArchived(db, id, false, now);
}

/** How a category is used, so the form can offer Delete only when it is unused (§5.10). */
export async function getCategoryUsage(db: DbClient, id: number): Promise<CategoryUsage> {
  await requireCategory(db, id);
  return getUsage(db, id);
}

/**
 * Deletes a custom category that no transaction and no budget record uses (FR-CAT-06, D-53).
 * Anything else can only be archived.
 */
export async function deleteCategory(db: DbClient, id: number): Promise<void> {
  await db.withTransaction(async (tx) => {
    const category = await requireCategory(tx, id);
    if (category.isDefault) {
      throw new CategoryError('DEFAULT_CATEGORY_NOT_DELETABLE', `Category ${id} is a default.`);
    }
    const usage = await getUsage(tx, id);
    if (usage.transactionCount > 0) {
      throw new CategoryError('CATEGORY_IN_USE', `Category ${id} has transactions.`, {
        transactionCount: usage.transactionCount,
      });
    }
    if (usage.hasBudgetHistory) {
      throw new CategoryError('CATEGORY_HAS_BUDGET_HISTORY', `Category ${id} has budgets.`);
    }
    await deleteRow(tx, id);
  });
}
