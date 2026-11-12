import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Dialog, EmptyState, IconButton, Screen } from '@/components/ui';
import { sampleTransaction } from '@/constants/sampleData';
import { TransactionForm } from '@/features/transactions/components/TransactionForm';
import { formatMinor } from '@/lib/money';
import { useToast } from '@/providers/ToastProvider';

/** Edit Transaction — UI_UX_AND_BRANDING.md §5.4, opened by tapping a (sample) transaction. */
export default function EditTransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { showToast } = useToast();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const transaction = sampleTransaction(id);

  if (!transaction) {
    return (
      <Screen>
        <EmptyState
          icon="help-circle-outline"
          title="Transaction not found"
          message="This transaction doesn't exist."
        />
      </Screen>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <IconButton icon="close" accessibilityLabel="Close" onPress={() => router.back()} />
          ),
          headerRight: () => (
            <IconButton
              icon="trash-outline"
              accessibilityLabel="Delete transaction"
              color="error"
              onPress={() => setConfirmingDelete(true)}
            />
          ),
        }}
      />
      <TransactionForm
        initial={{
          type: transaction.type,
          amountText: formatMinor(transaction.amountMinor).replace('Rs ', ''),
          categoryName: transaction.categoryName,
          note: transaction.note ?? '',
          dateLabel: transaction.dateLabel,
        }}
      />
      <Dialog
        visible={confirmingDelete}
        title="Delete this transaction?"
        message="This can't be undone."
        onDismiss={() => setConfirmingDelete(false)}
        actions={[
          { label: 'Cancel', onPress: () => setConfirmingDelete(false) },
          {
            label: 'Delete',
            variant: 'destructive',
            onPress: () => {
              setConfirmingDelete(false);
              showToast('Deleting arrives in Phase 3.');
            },
          },
        ]}
      />
    </>
  );
}
