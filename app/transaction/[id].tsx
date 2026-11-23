import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { AppText, EmptyState, ErrorBanner, IconButton, Screen } from '@/components/ui';
import type { TransactionRecord } from '@/db/repositories/transactionRepository';
import { useHeldStatus } from '@/features/sync/hooks/useHeldStatus';
import { TransactionForm } from '@/features/transactions/components/TransactionForm';
import {
  useTransaction,
  useTransactionActions,
} from '@/features/transactions/hooks/useTransactionData';
import { formatMinor } from '@/lib/money';
import type { TransactionFormValues } from '@/validation/transaction';

/** A positive whole-number id from the route, or `null` for anything else. */
function parseId(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function toFormValues(transaction: TransactionRecord): TransactionFormValues {
  return {
    type: transaction.type,
    amountText: formatMinor(transaction.amountMinor).replace('Rs ', ''),
    categoryId: transaction.categoryId,
    date: transaction.date,
    note: transaction.note ?? '',
  };
}

function CloseOnly() {
  return (
    <Stack.Screen
      options={{
        headerLeft: () => (
          <IconButton icon="close" accessibilityLabel="Close" onPress={() => router.back()} />
        ),
      }}
    />
  );
}

/** Edit Transaction — UI_UX_AND_BRANDING.md §5.4, FR-TXN-07 and FR-TXN-08. */
export default function EditTransactionScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = parseId(params.id);
  const loaded = useTransaction(id);
  const { update, remove } = useTransactionActions();
  const held = useHeldStatus(id === null ? null : { kind: 'transaction', id });
  const transaction = loaded.status === 'ready' ? loaded.data : null;
  const initial = useMemo(() => (transaction ? toFormValues(transaction) : null), [transaction]);

  if (loaded.status === 'loading') {
    return (
      <Screen>
        <CloseOnly />
        <AppText color="textSecondary">Loading…</AppText>
      </Screen>
    );
  }
  if (loaded.status === 'error') {
    return (
      <Screen>
        <CloseOnly />
        <ErrorBanner message="Couldn't load this transaction." onRetry={loaded.retry} />
      </Screen>
    );
  }
  if (!transaction || !initial || id === null) {
    return (
      <Screen>
        <CloseOnly />
        <EmptyState
          icon="help-circle-outline"
          title="Transaction not found"
          message="This transaction doesn't exist."
        />
      </Screen>
    );
  }

  return (
    <TransactionForm
      initial={initial}
      keptCategoryId={transaction.categoryId}
      held={held}
      onSave={(input) => update(id, input)}
      onDelete={() => remove(id)}
    />
  );
}
