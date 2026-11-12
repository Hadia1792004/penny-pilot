import { router, Stack } from 'expo-router';

import { IconButton } from '@/components/ui';
import { TransactionForm } from '@/features/transactions/components/TransactionForm';

/** Add Transaction (modal) — UI_UX_AND_BRANDING.md §5.4. */
export default function NewTransactionScreen() {
  return (
    <>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <IconButton icon="close" accessibilityLabel="Close" onPress={() => router.back()} />
          ),
        }}
      />
      <TransactionForm />
    </>
  );
}
