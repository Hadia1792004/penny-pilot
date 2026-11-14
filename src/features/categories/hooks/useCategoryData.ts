import { useCallback } from 'react';

import type { IconName } from '@/components/ui';
import type { Category, CategoryUsage } from '@/db/repositories/categoryRepository';
import { useAsyncData, type Loadable } from '@/features/transactions/hooks/useTransactionData';
import type { TransactionType } from '@/lib/money';
import { useDataVersion } from '@/providers/DataVersionProvider';
import { useDb } from '@/providers/DatabaseProvider';
import type { CategoryColorToken } from '@/theme';
import type { CategoryCreateInput, CategoryUpdateInput } from '@/validation/category';

import { toCategoryVisual } from '../categoryVisual';
import {
  archiveCategory,
  createCategory,
  deleteCategory,
  getCategory,
  getCategoryUsage,
  hasActiveBudget,
  listCategories,
  restoreCategory,
  updateCategory,
} from '../services/categoryService';

/** A row in Manage Categories (§5.9). */
export type CategoryListItem = {
  id: number;
  name: string;
  icon: IconName;
  color: CategoryColorToken;
  isDefault: boolean;
};

/**
 * The active or archived categories of `type`. Reloads after every committed write (the data
 * version), so the list is current when the user comes back from the form.
 */
export function useCategoryList(
  type: TransactionType,
  archived: boolean,
): Loadable<CategoryListItem[]> {
  const db = useDb();
  const { version } = useDataVersion();
  const load = useCallback(
    async () =>
      (await listCategories(db, type, archived)).map((category) => ({
        id: category.id,
        name: category.name,
        isDefault: category.isDefault,
        ...toCategoryVisual(category),
      })),
    [db, type, archived],
  );
  return useAsyncData(`${version}:${type}:${archived}`, load, 'Categories');
}

/**
 * The category being edited, how it is used (§5.10: Delete only when unused), and whether it has
 * a budget this month (the archive dialog then says the budget ends too, FR-CAT-07).
 */
export type CategoryWithUsage = {
  category: Category;
  usage: CategoryUsage;
  hasActiveBudget: boolean;
};

/** `data` is `null` when no category has this id. */
export function useCategory(id: number | null): Loadable<CategoryWithUsage | null> {
  const db = useDb();
  const load = useCallback(async () => {
    if (id === null) return null;
    const category = await getCategory(db, id);
    if (!category) return null;
    return {
      category,
      usage: await getCategoryUsage(db, id),
      hasActiveBudget: await hasActiveBudget(db, id),
    };
  }, [db, id]);
  return useAsyncData(String(id), load, 'The category');
}

/**
 * Writes through the category service; errors are thrown for the form to show. After each
 * committed write the data version increases once, so lists and pickers reload
 * (APP_ARCHITECTURE.md §5.1); a failed write changes nothing.
 */
export function useCategoryActions() {
  const db = useDb();
  const { bump } = useDataVersion();
  return {
    create: useCallback(
      async (input: CategoryCreateInput) => {
        await createCategory(db, input);
        bump();
      },
      [db, bump],
    ),
    update: useCallback(
      async (id: number, input: CategoryUpdateInput) => {
        await updateCategory(db, id, input);
        bump();
      },
      [db, bump],
    ),
    archive: useCallback(
      async (id: number) => {
        await archiveCategory(db, id);
        bump();
      },
      [db, bump],
    ),
    restore: useCallback(
      async (id: number) => {
        await restoreCategory(db, id);
        bump();
      },
      [db, bump],
    ),
    remove: useCallback(
      async (id: number) => {
        await deleteCategory(db, id);
        bump();
      },
      [db, bump],
    ),
  };
}
