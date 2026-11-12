import { useCallback, useEffect, useState } from 'react';

import type { IconName } from '@/components/ui';
import { listCategoriesForPicker } from '@/db/repositories/categoryRepository';
import type { TransactionRecord } from '@/db/repositories/transactionRepository';
import { toCategoryVisual } from '@/features/categories/categoryVisual';
import type { TransactionType } from '@/lib/money';
import { useDataVersion } from '@/providers/DataVersionProvider';
import { useDb } from '@/providers/DatabaseProvider';
import type { CategoryColorToken } from '@/theme';
import type { TransactionInput } from '@/validation/transaction';

import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  updateTransaction,
} from '../services/transactionService';

/** Loading state of data read for a screen. */
export type Loadable<T> =
  | { status: 'loading' }
  /** `refreshing`: newer data is being loaded; `data` is the previous answer meanwhile. */
  | { status: 'ready'; data: T; refreshing?: boolean }
  | { status: 'error'; retry: () => void };

type Outcome<T> = { request: string; ok: true; data: T } | { request: string; ok: false };

/**
 * Runs `load` whenever `key` changes (or on retry) and reports loading, ready or error. The
 * result is stored with the request it answers, so a newer request shows "loading" until its
 * own answer arrives and a late answer to an older request is ignored. `load` must be stable
 * (wrap it in `useCallback`).
 */
export function useAsyncData<T>(
  key: string,
  load: () => Promise<T>,
  what: string,
  { keepPrevious = false }: { keepPrevious?: boolean } = {},
): Loadable<T> {
  const [attempt, setAttempt] = useState(0);
  const [outcome, setOutcome] = useState<Outcome<T> | null>(null);
  const request = `${key}#${attempt}`;
  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  useEffect(() => {
    let cancelled = false;
    load().then(
      (data) => {
        if (!cancelled) setOutcome({ request, ok: true, data });
      },
      (error: unknown) => {
        if (__DEV__) console.error(`${what} could not be loaded.`, error);
        if (!cancelled) setOutcome({ request, ok: false });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [request, load, what]);

  if (!outcome || outcome.request !== request) {
    // Reloading after a change: keep the previous figures instead of a blank screen (§5.1).
    if (keepPrevious && outcome?.ok)
      return { status: 'ready', data: outcome.data, refreshing: true };
    return { status: 'loading' };
  }
  return outcome.ok ? { status: 'ready', data: outcome.data } : { status: 'error', retry };
}

export type CategoryOption = {
  id: number;
  name: string;
  icon: IconName;
  color: CategoryColorToken;
};

/**
 * Active categories of `type` for the form's grid (FR-TXN-03); when editing, `keptCategoryId`
 * stays selectable even if archived since (FR-TXN-07). Reloads when the type changes.
 */
export function useCategoryOptions(
  type: TransactionType,
  keptCategoryId: number | null,
): Loadable<CategoryOption[]> {
  const db = useDb();
  const load = useCallback(
    async () =>
      (await listCategoriesForPicker(db, type, keptCategoryId)).map((category) => ({
        id: category.id,
        name: category.name,
        ...toCategoryVisual(category),
      })),
    [db, type, keptCategoryId],
  );
  return useAsyncData(`${type}:${keptCategoryId}`, load, 'Categories');
}

/** The transaction being edited; `data` is `null` when no transaction has this id. */
export function useTransaction(id: number | null): Loadable<TransactionRecord | null> {
  const db = useDb();
  const load = useCallback(
    () => (id === null ? Promise.resolve(null) : getTransaction(db, id)),
    [db, id],
  );
  return useAsyncData(String(id), load, 'The transaction');
}

/**
 * Writes through the transaction service; errors are thrown for the form to show. After each
 * committed write the data version increases once, so Home and other data screens reload
 * (APP_ARCHITECTURE.md §5.1); a failed write changes nothing.
 */
export function useTransactionActions() {
  const db = useDb();
  const { bump } = useDataVersion();
  return {
    create: useCallback(
      async (input: TransactionInput) => {
        await createTransaction(db, input);
        bump();
      },
      [db, bump],
    ),
    update: useCallback(
      async (id: number, input: TransactionInput) => {
        await updateTransaction(db, id, input);
        bump();
      },
      [db, bump],
    ),
    remove: useCallback(
      async (id: number) => {
        await deleteTransaction(db, id);
        bump();
      },
      [db, bump],
    ),
  };
}
