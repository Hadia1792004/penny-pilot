import { useMemo } from 'react';

import {
  newTransactionValues,
  TransactionForm,
} from '@/features/transactions/components/TransactionForm';
import { useTransactionActions } from '@/features/transactions/hooks/useTransactionData';

/** Add Transaction (modal) — UI_UX_AND_BRANDING.md §5.4, FR-TXN-01. */
export default function NewTransactionScreen() {
  const { create } = useTransactionActions();
  const initial = useMemo(() => newTransactionValues(), []);

  return <TransactionForm initial={initial} onSave={create} />;
}
